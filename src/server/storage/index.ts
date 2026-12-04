import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { isSafeKey } from "@/lib/media-types";

// Storage abstraction for uploaded media. LOCAL driver writes to ./.uploads/ (gitignored).
// The S3 driver is a STUB: it is selected only when S3_BUCKET (+ credentials) are configured and every call throws
// "S3 adapter not implemented" until a real adapter (AWS SDK / R2 / MinIO) is added.
export interface Storage {
  readonly driver: "local" | "s3";
  put(key: string, data: Buffer): Promise<void>;
  stat(key: string): Promise<{ size: number } | null>;
  /** Web stream of the file, optionally an inclusive byte range. */
  read(key: string, range?: { start: number; end: number }): Promise<ReadableStream<Uint8Array>>;
  remove(key: string): Promise<void>;
}

const assertKey = (key: string) => {
  if (!isSafeKey(key)) throw new Error("Invalid storage key");
};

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
}

export class S3Storage implements Storage {
  readonly driver = "s3" as const;
  private nope(): never {
    throw new Error("S3 adapter not implemented");
  }
  async put(): Promise<void> { this.nope(); }
  async stat(): Promise<{ size: number } | null> { return this.nope(); }
  async read(): Promise<ReadableStream<Uint8Array>> { return this.nope(); }
  async remove(): Promise<void> { this.nope(); }
}

let cached: Storage | undefined;
export function getStorage(): Storage {
  const s3 = process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY;
  return (cached ??= s3 ? new S3Storage() : new LocalStorage());
}
