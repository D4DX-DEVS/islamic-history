// Pure helpers shared by the upload route, the serving route and tests: magic-byte sniffing and HTTP Range parsing.
// Never trust file extensions or client-supplied Content-Type: only the bytes decide.

export type MediaKindName = "IMAGE" | "AUDIO" | "VIDEO";
export type Sniffed = { kind: MediaKindName; mime: string; ext: string };

export const MB = 1024 * 1024;
export const MAX_BYTES: Record<MediaKindName, number> = { IMAGE: 10 * MB, AUDIO: 40 * MB, VIDEO: 100 * MB };
export const IMAGE_MAX_PX = 1600;
export const THUMB_PX = 480;

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Detects jpeg/png/webp/gif, mp3/m4a/ogg/wav, mp4/webm from magic bytes. SVG, executables and everything else -> null. */
export function sniffMedia(b: Uint8Array): Sniffed | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { kind: "IMAGE", mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG" && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return { kind: "IMAGE", mime: "image/png", ext: "png" };
  const head = ascii(b, 0, 6);
  if (head === "GIF87a" || head === "GIF89a") return { kind: "IMAGE", mime: "image/gif", ext: "gif" };
  if (ascii(b, 0, 4) === "RIFF") {
    const t = ascii(b, 8, 12);
    if (t === "WEBP") return { kind: "IMAGE", mime: "image/webp", ext: "webp" };
    if (t === "WAVE") return { kind: "AUDIO", mime: "audio/wav", ext: "wav" };
    return null;
  }
  if (ascii(b, 0, 4) === "OggS") return { kind: "AUDIO", mime: "audio/ogg", ext: "ogg" };
  if (ascii(b, 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)) return { kind: "AUDIO", mime: "audio/mpeg", ext: "mp3" };
  if (ascii(b, 4, 8) === "ftyp") {
    const brand = ascii(b, 8, 12);
    if (brand === "M4A " || brand === "M4B " || brand === "M4P ") return { kind: "AUDIO", mime: "audio/mp4", ext: "m4a" };
    if (/^(isom|iso2|mp41|mp42|avc1|dash|MSNV|f4v )/.test(brand)) return { kind: "VIDEO", mime: "video/mp4", ext: "mp4" };
    return null;
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) {
    const probe = new TextDecoder("latin1").decode(b.subarray(0, Math.min(b.length, 64)));
    return probe.includes("webm") ? { kind: "VIDEO", mime: "video/webm", ext: "webm" } : null;
  }
  return null;
}

export type RangeResult = { type: "full" } | { type: "invalid" } | { type: "partial"; start: number; end: number };

/** Parses a single-range `Range: bytes=...` header against a file size. Multi-range and non-bytes units are ignored (served in full). */
export function parseRange(header: string | null | undefined, size: number): RangeResult {
  if (!header) return { type: "full" };
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m) return { type: "full" };
  const [, a, b] = m;
  if (a === "" && b === "") return { type: "invalid" };
  if (size <= 0) return { type: "invalid" };
  if (a === "") {
    const n = Number(b); // suffix: last n bytes
    if (n === 0) return { type: "invalid" };
    return { type: "partial", start: Math.max(0, size - n), end: size - 1 };
  }
  const start = Number(a);
  if (!Number.isSafeInteger(start) || start >= size) return { type: "invalid" };
  const end = b === "" ? size - 1 : Math.min(Number(b), size - 1);
  if (!Number.isSafeInteger(end) || end < start) return { type: "invalid" };
  return { type: "partial", start, end };
}

/** Storage keys are `<32 hex>.<ext>` or `<32 hex>-t.webp` (thumbnail). Anything else is rejected (path traversal safe). */
export const STORAGE_KEY_RE = /^[a-f0-9]{32}(-t)?\.(jpg|png|gif|webp|mp3|m4a|ogg|wav|mp4|webm)$/;
export const isSafeKey = (k: string) => STORAGE_KEY_RE.test(k);
export const mediaUrlFor = (key: string) => `/media/${key}`;
export const keyFromUrl = (url: string) => (url.startsWith("/media/") ? url.slice(7) : null);

/**
 * Storage key of a media URL in any of its forms: the stored path `/media/<key>`, the same path on this site, or a CDN URL
 * `https://<cdn>/<folder>/<key>`. Keys are 32 random hex chars, so the last path segment identifies the file wherever it is served.
 */
export function mediaKeyOf(url: string): string | null {
  let path: string;
  try {
    path = new URL(url, "http://local.invalid").pathname;
  } catch {
    return null;
  }
  const last = path.slice(path.lastIndexOf("/") + 1);
  return isSafeKey(last) ? last : null;
}
/** The canonical same-origin path for any media URL (offline caches always use it), or null for non-media URLs. */
export const canonicalMediaPath = (url: string): string | null => {
  const k = mediaKeyOf(url);
  return k ? mediaUrlFor(k) : null;
};
