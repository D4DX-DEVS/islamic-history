import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { isSafeKey } from "@/lib/media-types";
import { cdnBase } from "@/lib/media-url";

// Storage for uploaded media. Server-only: credentials never leave this module.
//  - SpacesStorage (DigitalOcean Spaces, S3-compatible API) when DO_SPACES_* are configured: uploads, reads and deletes go to
//    DO_SPACES_ENDPOINT; public files are delivered from DO_SPACES_CDN_ENDPOINT (see src/lib/media-url.ts).
//  - LocalStorage (./.uploads/, gitignored) otherwise, for development without Spaces.
// Keys are random and never reused ("<32 hex>.<ext>"), so a new or replaced file always gets a new URL: CDN and browser caches
// never serve stale bytes, and objects can be cached as immutable.
export type Visibility = "public" | "private";
export type PutOptions = { contentType: string; visibility?: Visibility };

export interface Storage {
  readonly driver: "local" | "spaces";
  put(key: string, data: Buffer, opts: PutOptions): Promise<void>;
  stat(key: string): Promise<{ size: number } | null>;
  /** Web stream of the file, optionally an inclusive byte range. */
  read(key: string, range?: { start: number; end: number }): Promise<ReadableStream<Uint8Array>>;
  remove(key: string): Promise<void>;
  /** Short-lived URL for a PRIVATE file (never the CDN). Local storage has none: private files are streamed by the app. */
  signedUrl(key: string, ttlSeconds?: number): Promise<string | null>;
}

export const PUBLIC_CACHE_CONTROL = "public, max-age=31536000, immutable";
export const PRIVATE_CACHE_CONTROL = "private, no-store";

const assertKey = (key: string) => {
  if (!isSafeKey(key)) throw new Error("Invalid storage key");
};

export class StorageError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = "StorageError";
  }
}

export class LocalStorage implements Storage {
  readonly driver = "local" as const;
  constructor(private root = path.resolve(process.cwd(), ".uploads")) {}
  private file(key: string) {
    assertKey(key);
    const p = path.join(this.root, key);
    if (path.dirname(p) !== this.root) throw new Error("Invalid storage key"); // belt and braces against traversal
    return p;
  }
  async put(key: string, data: Buffer) {
    await mkdir(this.root, { recursive: true });
    await writeFile(this.file(key), data, { flag: "wx" }); // never overwrite
  }
  async stat(key: string) {
    try {
      const s = await stat(this.file(key));
      return s.isFile() ? { size: s.size } : null;
    } catch {
      return null;
    }
  }
  async read(key: string, range?: { start: number; end: number }) {
    return Readable.toWeb(createReadStream(this.file(key), range)) as unknown as ReadableStream<Uint8Array>;
  }
  async remove(key: string) {
    await rm(this.file(key), { force: true });
  }
  async signedUrl() {
    return null;
  }
}

export type SpacesConfig = { key: string; secret: string; endpoint: string; bucket: string; folder: string };

/** Spaces settings from the environment, or null when Spaces is not configured (env.ts rejects a partial configuration). */
export function spacesConfig(e: Record<string, string | undefined> = process.env): SpacesConfig | null {
  const key = e.DO_SPACES_KEY?.trim(), secret = e.DO_SPACES_SECRET?.trim(), endpoint = e.DO_SPACES_ENDPOINT?.trim(), bucket = e.DO_SPACES_BUCKET?.trim();
  if (!key || !secret || !endpoint || !bucket) return null;
  return { key, secret, endpoint: endpoint.replace(/\/+$/, ""), bucket, folder: (e.DO_SPACES_FOLDER ?? "").trim().replace(/^\/+|\/+$/g, "") };
}

/** Region from a Spaces endpoint (`https://sgp1.digitaloceanspaces.com` -> `sgp1`); the S3 signer needs one. */
export const regionOf = (endpoint: string) => new URL(endpoint).hostname.split(".")[0] || "us-east-1";

const isNotFound = (e: unknown) => e instanceof S3ServiceException && (e.name === "NotFound" || e.name === "NoSuchKey" || e.$metadata?.httpStatusCode === 404);

export class SpacesStorage implements Storage {
  readonly driver = "spaces" as const;
  readonly client: S3Client;
  constructor(private cfg: SpacesConfig, client?: S3Client) {
    this.client = client ?? new S3Client({
      endpoint: cfg.endpoint, region: regionOf(cfg.endpoint), forcePathStyle: false,
      credentials: { accessKeyId: cfg.key, secretAccessKey: cfg.secret },
      maxAttempts: 3, // the SDK retries throttling / network / 5xx errors with backoff
    });
  }
  /** Object key inside the bucket: `<folder>/<key>`. */
  objectKey(key: string) {
    assertKey(key);
    return this.cfg.folder ? `${this.cfg.folder}/${key}` : key;
  }
  private async call<T>(what: string, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof StorageError) throw e;
      const name = e instanceof Error ? e.name : "Error";
      throw new StorageError(`Spaces ${what} failed (${name})`, e); // no credentials or URLs with signatures in the message
    }
  }
  async put(key: string, data: Buffer, opts: PutOptions) {
    const Key = this.objectKey(key);
    if (await this.stat(key)) throw new StorageError("Spaces put refused: object already exists"); // same never-overwrite rule as local
    const priv = opts.visibility === "private";
    await this.call("upload", () => this.client.send(new PutObjectCommand({
      Bucket: this.cfg.bucket, Key, Body: data, ContentType: opts.contentType, ContentLength: data.length,
      ACL: priv ? "private" : "public-read", CacheControl: priv ? PRIVATE_CACHE_CONTROL : PUBLIC_CACHE_CONTROL,
    })));
  }
  async stat(key: string) {
    const Key = this.objectKey(key);
    try {
      const h = await this.client.send(new HeadObjectCommand({ Bucket: this.cfg.bucket, Key }));
      return { size: Number(h.ContentLength ?? 0) };
    } catch (e) {
      if (isNotFound(e)) return null;
      throw new StorageError(`Spaces stat failed (${e instanceof Error ? e.name : "Error"})`, e);
    }
  }
  async read(key: string, range?: { start: number; end: number }) {
    const Key = this.objectKey(key);
    const r = await this.call("download", () => this.client.send(new GetObjectCommand({
      Bucket: this.cfg.bucket, Key, ...(range ? { Range: `bytes=${range.start}-${range.end}` } : {}),
    })));
    if (!r.Body) throw new StorageError("Spaces download returned no body");
    return r.Body.transformToWebStream() as ReadableStream<Uint8Array>;
  }
  async remove(key: string) {
    const Key = this.objectKey(key);
    await this.call("delete", () => this.client.send(new DeleteObjectCommand({ Bucket: this.cfg.bucket, Key })));
  }
  async signedUrl(key: string, ttlSeconds = 300) {
    // Signed against the Spaces endpoint, never the CDN: a private object is never cached or served by the public CDN.
    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.cfg.bucket, Key: this.objectKey(key) }), { expiresIn: ttlSeconds });
  }
  /** Public CDN URL of a public object. */
  publicUrl(key: string) {
    const base = cdnBase();
    if (!base) throw new StorageError("DO_SPACES_CDN_ENDPOINT is not configured");
    assertKey(key);
    return `${base}/${key}`;
  }
}

let cached: Storage | undefined;
export function getStorage(): Storage {
  if (cached) return cached;
  const cfg = spacesConfig();
  return (cached = cfg ? new SpacesStorage(cfg) : new LocalStorage());
}
