// DigitalOcean Spaces driver + CDN URL mapping, against a recording fake S3 client (no network, no credentials).
import { describe, expect, it } from "vitest";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { PUBLIC_CACHE_CONTROL, PRIVATE_CACHE_CONTROL, regionOf, SpacesStorage, spacesConfig, StorageError } from "./index";
import { cdnBase, publicBlocks, publicMediaUrl } from "@/lib/media-url";
import { canonicalMediaPath, mediaKeyOf } from "@/lib/media-types";
import type { Block } from "@/lib/content/types";

const KEY = "0123456789abcdef0123456789abcdef.jpg";
const cfg = { key: "AK", secret: "SK", endpoint: "https://sgp1.digitaloceanspaces.com", bucket: "ih-bucket", folder: "islamic-history" };
const notFound = () => new S3ServiceException({ name: "NotFound", $fault: "client", $metadata: { httpStatusCode: 404 } });

function fake(existing = new Map<string, number>()) {
  const sent: unknown[] = [];
  const client = {
    send: async (cmd: unknown) => {
      sent.push(cmd);
      if (cmd instanceof HeadObjectCommand) {
        const n = existing.get(cmd.input.Key!);
        if (n === undefined) throw notFound();
        return { ContentLength: n };
      }
      if (cmd instanceof PutObjectCommand) { existing.set(cmd.input.Key!, (cmd.input.Body as Buffer).length); return {}; }
      if (cmd instanceof DeleteObjectCommand) { existing.delete(cmd.input.Key!); return {}; }
      if (cmd instanceof GetObjectCommand) return { Body: { transformToWebStream: () => new ReadableStream() } };
      throw new Error("unexpected command");
    },
  } as unknown as S3Client;
  return { client, sent, existing };
}

describe("SpacesStorage", () => {
  it("uploads public files under the folder with type, public-read ACL and immutable caching", async () => {
    const f = fake();
    const s = new SpacesStorage(cfg, f.client);
    await s.put(KEY, Buffer.from("abc"), { contentType: "image/jpeg" });
    const put = f.sent.find((c) => c instanceof PutObjectCommand) as PutObjectCommand;
    expect(put.input).toMatchObject({ Bucket: "ih-bucket", Key: `islamic-history/${KEY}`, ContentType: "image/jpeg", ACL: "public-read", CacheControl: PUBLIC_CACHE_CONTROL, ContentLength: 3 });
  });
  it("keeps private files private (ACL private, no-store) and signs their URLs against the Spaces endpoint, never the CDN", async () => {
    const f = fake();
    const real = new S3Client({ endpoint: cfg.endpoint, region: regionOf(cfg.endpoint), credentials: { accessKeyId: "AK", secretAccessKey: "SK" } });
    const s = new SpacesStorage(cfg, f.client);
    await s.put(KEY, Buffer.from("x"), { contentType: "image/jpeg", visibility: "private" });
    expect((f.sent.find((c) => c instanceof PutObjectCommand) as PutObjectCommand).input).toMatchObject({ ACL: "private", CacheControl: PRIVATE_CACHE_CONTROL });
    const url = await new SpacesStorage(cfg, real).signedUrl(KEY, 60);
    expect(url).toMatch(/^https:\/\/ih-bucket\.sgp1\.digitaloceanspaces\.com\/islamic-history\/0123456789abcdef0123456789abcdef\.jpg\?/);
    expect(url).toContain("X-Amz-Expires=60");
    expect(url).not.toContain("cdn");
  });
  it("never overwrites an existing object", async () => {
    const f = fake(new Map([[`islamic-history/${KEY}`, 3]]));
    await expect(new SpacesStorage(cfg, f.client).put(KEY, Buffer.from("abc"), { contentType: "image/jpeg" })).rejects.toBeInstanceOf(StorageError);
    expect(f.sent.some((c) => c instanceof PutObjectCommand)).toBe(false);
  });
  it("stat returns size or null for a missing object; remove deletes; read passes the byte range", async () => {
    const f = fake(new Map([[`islamic-history/${KEY}`, 42]]));
    const s = new SpacesStorage(cfg, f.client);
    expect(await s.stat(KEY)).toEqual({ size: 42 });
    expect(await s.stat("ffffffffffffffffffffffffffffffff.png")).toBeNull();
    await s.read(KEY, { start: 0, end: 9 });
    expect((f.sent.find((c) => c instanceof GetObjectCommand) as GetObjectCommand).input.Range).toBe("bytes=0-9");
    await s.remove(KEY);
    expect(f.existing.size).toBe(0);
  });
  it("rejects unsafe keys and wraps SDK errors without leaking details", async () => {
    const s = new SpacesStorage(cfg, { send: async () => { throw Object.assign(new Error("secret-bearing message SK"), { name: "NetworkingError" }); } } as unknown as S3Client);
    await expect(s.remove("../etc/passwd")).rejects.toThrow("Invalid storage key");
    await expect(s.remove(KEY)).rejects.toThrow("Spaces delete failed (NetworkingError)");
    await expect(s.remove(KEY)).rejects.not.toThrow(/SK/);
  });
  it("reads its configuration only when every required variable is set; region comes from the endpoint", () => {
    expect(spacesConfig({ DO_SPACES_KEY: "a", DO_SPACES_SECRET: "b", DO_SPACES_ENDPOINT: "https://ams3.digitaloceanspaces.com/", DO_SPACES_BUCKET: "c", DO_SPACES_FOLDER: "/x/y/" })).toEqual({ key: "a", secret: "b", endpoint: "https://ams3.digitaloceanspaces.com", bucket: "c", folder: "x/y" });
    expect(spacesConfig({ DO_SPACES_KEY: "a" })).toBeNull();
    expect(regionOf("https://ams3.digitaloceanspaces.com")).toBe("ams3");
  });
});

describe("CDN URLs", () => {
  const env = { DO_SPACES_KEY: "a", DO_SPACES_BUCKET: "b", DO_SPACES_CDN_ENDPOINT: "https://b.sgp1.cdn.digitaloceanspaces.com/", DO_SPACES_FOLDER: "ih" };
  const base = cdnBase(env);
  it("maps stored /media paths to the CDN and leaves everything else alone", () => {
    expect(base).toBe("https://b.sgp1.cdn.digitaloceanspaces.com/ih");
    expect(publicMediaUrl(`/media/${KEY}`, base)).toBe(`https://b.sgp1.cdn.digitaloceanspaces.com/ih/${KEY}`);
    expect(publicMediaUrl("https://youtu.be/abc", base)).toBe("https://youtu.be/abc");
    expect(publicMediaUrl("/media/../../etc", base)).toBe("/media/../../etc");
    expect(publicMediaUrl(`/media/${KEY}`, null)).toBe(`/media/${KEY}`); // no CDN configured: unchanged (served by /media)
    expect(publicMediaUrl(undefined, base)).toBeUndefined();
    expect(cdnBase({})).toBeNull();
  });
  it("rewrites media-library blocks only", () => {
    const blocks: Block[] = [
      { id: "1", type: "image", url: `/media/${KEY}`, alt: { ml: "", en: "" }, caption: { ml: "", en: "" } },
      { id: "2", type: "gallery", images: [{ url: `/media/${KEY}`, alt: { ml: "", en: "" }, caption: { ml: "", en: "" } }] },
      { id: "3", type: "audio", source: "media", url: "/media/0123456789abcdef0123456789abcdef.mp3", caption: { ml: "", en: "" } },
      { id: "4", type: "video", source: "youtube", url: "https://youtu.be/x", caption: { ml: "", en: "" } },
      { id: "5", type: "paragraph", text: { ml: "a", en: "b" } },
    ];
    const out = publicBlocks(blocks, base);
    expect(out[0]).toMatchObject({ url: `${base}/${KEY}` });
    expect((out[1] as Extract<Block, { type: "gallery" }>).images[0].url).toBe(`${base}/${KEY}`);
    expect(out[2]).toMatchObject({ url: `${base}/0123456789abcdef0123456789abcdef.mp3` });
    expect(out[3]).toBe(blocks[3]);
    expect(out[4]).toBe(blocks[4]);
    expect(publicBlocks(blocks, null)).toBe(blocks);
  });
  it("recognises a media file in any of its URL forms", () => {
    expect(mediaKeyOf(`${base}/${KEY}`)).toBe(KEY);
    expect(mediaKeyOf(`/media/${KEY}`)).toBe(KEY);
    expect(canonicalMediaPath(`${base}/${KEY.replace(".jpg", "-t.webp")}`)).toBe(`/media/${KEY.replace(".jpg", "-t.webp")}`);
    expect(mediaKeyOf("https://evil.test/x.jpg")).toBeNull();
  });
});
