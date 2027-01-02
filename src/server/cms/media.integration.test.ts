import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// guard.ts pulls in next-auth via session.ts, which cannot load outside Next; the core functions never call it.
vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));

import sharp from "sharp";
import { db } from "@/lib/db";
import { keyFromUrl } from "@/lib/media-types";
import { getStorage } from "../storage";
import { deleteMedia, findMediaUsages, ingestUpload, listMedia, updateMedia } from "./media";
import type { CmsActor } from "./guard";

const RUN = `ITMEDIA${Date.now()}`;
let editor: CmsActor, publisher: CmsActor;
const mediaIds: string[] = [];
const goodMeta = { captionMl: `${RUN} അടിക്കുറിപ്പ്`, captionEn: `${RUN} caption`, credit: "Test Credit", licence: "CC0", acknowledged: true };

const png = (w = 8, h = 8) => sharp({ create: { width: w, height: h, channels: 3, background: "#884422" } }).png().toBuffer();
const wav = () => { const b = Buffer.alloc(44); b.write("RIFF", 0); b.write("WAVE", 8); b.write("fmt ", 12); return b; };

beforeAll(async () => {
  const get = async (n: string) => { const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@local.test` } }); return { id: u.id, role: u.adminRole! }; };
  editor = await get("editor");
  publisher = await get("publisher");
});
afterAll(async () => {
  await db.article.deleteMany({ where: { slug: { startsWith: RUN.toLowerCase() } } });
  for (const id of mediaIds) await deleteMedia(editor, id).catch(() => undefined);
  await db.media.deleteMany({ where: { captionMl: { startsWith: RUN } } });
  await db.auditLog.deleteMany({ where: { entity: "Media", entityId: { in: mediaIds } } });
  await db.$disconnect();
});

describe("media library (FR-95)", () => {
  it("denies roles without media.manage", async () => {
    expect(await ingestUpload(publisher, { bytes: await png(), meta: goodMeta })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await deleteMedia(publisher, "x")).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await updateMedia(publisher, "x", goodMeta)).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });

  it("rejects SVG, renamed executables and unknown bytes (type comes from magic bytes only)", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>');
    expect(await ingestUpload(editor, { bytes: svg, meta: goodMeta })).toMatchObject({ ok: false, code: "UNSUPPORTED" });
    const exe = Buffer.concat([Buffer.from([0x4d, 0x5a, 0x90, 0x00]), Buffer.alloc(64)]); // would be "evil.jpg"
    expect(await ingestUpload(editor, { bytes: exe, meta: goodMeta })).toMatchObject({ ok: false, code: "UNSUPPORTED" });
  });

  it("enforces size limits per kind", async () => {
    const bigWav = Buffer.concat([wav(), Buffer.alloc(40 * 1024 * 1024)]);
    expect(await ingestUpload(editor, { bytes: bigWav, meta: goodMeta })).toMatchObject({ ok: false, code: "TOO_LARGE" });
    const hugeJpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(10 * 1024 * 1024 + 20)]);
    expect(await ingestUpload(editor, { bytes: hugeJpeg, meta: goodMeta })).toMatchObject({ ok: false, code: "TOO_LARGE" });
  });

  it("accepts an image with no details, which can be added or left empty later", async () => {
    const empty = { captionMl: "", captionEn: " ", credit: "", licence: "" };
    const none = { captionMl: null, captionEn: null, credit: null, licence: null };
    const r = await ingestUpload(editor, { bytes: await png(), meta: { ...empty, acknowledged: false } });
    expect(r).toMatchObject({ ok: true, media: { kind: "IMAGE", ...none } });
    if (!r.ok) return;
    expect(await updateMedia(editor, r.media.id, { ...empty, captionEn: "added later" })).toMatchObject({ ok: true, media: { ...none, captionEn: "added later" } });
    expect(await updateMedia(editor, r.media.id, empty)).toMatchObject({ ok: true, media: none });
    expect(await deleteMedia(editor, r.media.id)).toEqual({ ok: true });
    await db.auditLog.deleteMany({ where: { entity: "Media", entityId: r.media.id } });
  });

  it("stores a resized, metadata-stripped image with a thumbnail and audit row", async () => {
    const withExif = await sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#228844" } })
      .jpeg().withExif({ IFD0: { Copyright: "secret-owner" } }).toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeDefined();
    const r = await ingestUpload(editor, { bytes: withExif, meta: goodMeta });
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return;
    mediaIds.push(r.media.id);
    expect(r.media).toMatchObject({ kind: "IMAGE", mimeType: "image/jpeg", credit: "Test Credit", licence: "CC0" });
    expect(r.media.url).toMatch(/^\/media\/[a-f0-9]{32}\.jpg$/);
    const store = getStorage();
    const key = keyFromUrl(r.media.url)!;
    const chunks: Buffer[] = [];
    for await (const c of (await store.read(key)) as unknown as AsyncIterable<Uint8Array>) chunks.push(Buffer.from(c));
    const meta = await sharp(Buffer.concat(chunks)).metadata();
    expect(meta.width).toBe(1600);
    expect(meta.exif).toBeUndefined();
    expect(await store.stat(key.replace(".jpg", "-t.webp"))).not.toBeNull();
    expect(await db.auditLog.count({ where: { entity: "Media", entityId: r.media.id, action: "media.upload" } })).toBe(1);
  });

  it("stores audio as-is (no credit needed) with a compression-pending note", async () => {
    const r = await ingestUpload(editor, { bytes: wav(), meta: { captionMl: `${RUN} ഓഡിയോ`, captionEn: "audio", credit: "", licence: "", acknowledged: false } });
    expect(r).toMatchObject({ ok: true, media: { kind: "AUDIO", mimeType: "audio/wav", sizeBytes: 44 } });
    if (r.ok) { mediaIds.push(r.media.id); expect(r.note).toMatch(/ffmpeg/); }
  });

  it("lists with search and kind filter; edits the details", async () => {
    expect((await listMedia({ q: RUN, kind: "AUDIO" })).items.every((m) => m.kind === "AUDIO")).toBe(true);
    expect((await listMedia({ q: RUN })).total).toBe(2);
    const id = mediaIds[0];
    expect(await updateMedia(editor, id, { captionMl: `${RUN} പുതിയത്`, captionEn: "new", credit: "C2", licence: "CC0" })).toMatchObject({ ok: true, media: { credit: "C2" } });
  });

  it("blocks deletion while referenced (cover FK and embed in article body), then deletes files + row", async () => {
    const id = mediaIds[0];
    const media = await db.media.findUniqueOrThrow({ where: { id } });
    const era = await db.era.findFirstOrThrow();
    const art = await db.article.create({ data: { slug: `${RUN.toLowerCase()}-a`, eraId: era.id, isDemo: true, coverId: id } });
    const del = await deleteMedia(editor, id);
    expect(del).toMatchObject({ ok: false, code: "IN_USE" });
    expect((await findMediaUsages(id)).map((u) => u.type)).toEqual(["Article"]);

    await db.article.update({ where: { id: art.id }, data: { coverId: null, translations: { create: { lang: "ml", title: "t", body: [{ id: "b1", type: "image", mediaUrl: media.url }] } } } });
    expect((await findMediaUsages(id)).map((u) => u.type)).toEqual(["Article body"]);
    expect(await deleteMedia(editor, id)).toMatchObject({ ok: false, code: "IN_USE" });
    expect(await db.media.count({ where: { id } })).toBe(1);

    await db.articleTranslation.deleteMany({ where: { articleId: art.id } });
    expect(await deleteMedia(editor, id)).toEqual({ ok: true });
    expect(await db.media.count({ where: { id } })).toBe(0);
    expect(await getStorage().stat(keyFromUrl(media.url)!)).toBeNull();
    expect(await db.auditLog.count({ where: { entityId: id, action: "media.delete" } })).toBe(1);
  });
});
