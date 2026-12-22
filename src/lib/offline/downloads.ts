// Download records + helpers (pure parts are unit-tested). Content lives in Cache Storage (SAVED_CACHE); metadata in IndexedDB.
import { SAVED_CACHE, SHARED_RECORD_ID } from "./constants";
import { idbAll, idbClear, idbDelete, idbPut } from "./idb";
import { estimateTotal, type AssetKind, type SizeProbe } from "./size-estimate";
import { canonicalMediaPath } from "@/lib/media-types";

/** Media files may be shown from the CDN; offline copies are always fetched and stored under the same-origin `/media/<key>` path,
 *  which the service worker also uses to answer requests for the CDN URL while offline. Other URLs are unchanged. */
export const offlineUrl = (u: string): string => canonicalMediaPath(u) ?? u;

export type DownloadRecord = {
  id: string; // "article:<slug>" | "era:<slug>" | "path:<slug>" | "audio:<url>" | "__shared__"
  kind: "article" | "era" | "path" | "audio" | "shared";
  title: string;
  urls: string[];
  bytes: number;
  savedAt: number;
};

/** Page of a downloaded article, era or path. Audio-only downloads have no page of their own. */
export function recordHref(rec: Pick<DownloadRecord, "id" | "kind">): string | null {
  const base = { article: "/articles/", era: "/eras/", path: "/paths/", audio: null, shared: null }[rec.kind];
  return base ? base + rec.id.slice(rec.kind.length + 1) : null;
}

/** URLs that belong only to `rec` (not to any other record): safe to delete from the cache. */
export function urlsToDelete(rec: DownloadRecord, others: DownloadRecord[]): string[] {
  const keep = new Set(others.filter((o) => o.id !== rec.id).flatMap((o) => o.urls));
  return rec.urls.filter((u) => !keep.has(u));
}

const AUDIO_RE = /\.(mp3|m4a|aac|ogg|oga|opus|wav|weba)$/i;
const IMAGE_RE = /\.(png|jpe?g|webp|avif|gif|svg)$/i;
/** Assets referenced by article HTML: same-origin Next static chunks/CSS and /media or /_next/image pictures, plus media-library
 *  files served from the CDN (returned as their canonical /media path). */
export function extractAssets(html: string, origin: string): { statics: string[]; images: string[]; audio: string[] } {
  const statics = new Set<string>();
  const images = new Set<string>();
  const audio = new Set<string>();
  const re = /(?:src|href|srcSet|srcset)=["']([^"']+)["']/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    for (const part of m[1].split(",")) {
      const raw = part.trim().split(/\s+/)[0].replace(/&amp;/g, "&");
      if (!raw) continue;
      let u: URL;
      try { u = new URL(raw, origin); } catch { continue; }
      if (u.origin !== origin) {
        const p = canonicalMediaPath(u.href); // a media-library file delivered by the CDN
        if (p && AUDIO_RE.test(p)) audio.add(p);
        else if (p && IMAGE_RE.test(p)) images.add(p);
        continue;
      }
      if (u.pathname.startsWith("/_next/static/")) statics.add(u.pathname + u.search);
      else if (u.pathname.startsWith("/media/") && AUDIO_RE.test(u.pathname)) audio.add(u.pathname);
      else if (u.pathname === "/_next/image" || (u.pathname.startsWith("/media/") && IMAGE_RE.test(u.pathname))) images.add(u.pathname + u.search);
    }
  }
  return { statics: [...statics], images: [...images], audio: [...audio] };
}

export const hasCacheApi = () => typeof caches !== "undefined";
const abs = (u: string) => new URL(u, location.origin).toString();

export async function listRecords(): Promise<DownloadRecord[]> {
  try { return (await idbAll<DownloadRecord>("downloads")).sort((a, b) => b.savedAt - a.savedAt); } catch { return []; }
}

export async function headSize(url: string, signal?: AbortSignal): Promise<number | null> {
  try {
    const r = await fetch(offlineUrl(url), { method: "HEAD", signal, credentials: "same-origin" });
    const n = Number(r.headers.get("content-length"));
    return r.ok && r.headers.has("content-length") && isFinite(n) ? n : null;
  } catch { return null; }
}

export async function probeSizes(items: { url: string; kind: AssetKind }[], signal?: AbortSignal) {
  const probes: SizeProbe[] = [];
  for (const it of items) probes.push({ ...it, bytes: await headSize(it.url, signal) });
  return { probes, estimate: estimateTotal(probes) };
}

/** Fetch `url` fully (no Range header) and store it. Returns bytes stored and, for HTML, the text. */
async function putUrl(url: string, signal?: AbortSignal): Promise<{ bytes: number; text?: string }> {
  const res = await fetch(url, { signal, credentials: "same-origin" });
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
  const blob = await res.clone().blob();
  const cache = await caches.open(SAVED_CACHE);
  await cache.put(abs(url), res);
  const isHtml = (res.headers.get("content-type") || "").includes("text/html");
  return { bytes: blob.size, text: isHtml ? await blob.text() : undefined };
}

export type Plan = { id: string; kind: "article" | "era" | "path"; title: string; pages: string[]; audio: string[]; includeMedia: boolean };

const aborted = () => new DOMException("Aborted", "AbortError");

/**
 * Downloads pages (+ their static chunks, images and audio) and reports (done,total). Aborting rolls back everything this run added.
 * Image/audio/chunk failures are tolerated and counted in `skipped`; a page failure aborts the whole download.
 */
export async function downloadPlan(plan: Plan, onProgress: (done: number, total: number) => void, signal: AbortSignal): Promise<{ record: DownloadRecord; skipped: number }> {
  const cache = await caches.open(SAVED_CACHE);
  const existing = new Set((await cache.keys()).map((r) => r.url));
  const added: string[] = [];
  const urls: string[] = [];
  const sharedNew: string[] = [];
  let bytes = 0, skipped = 0, done = 0, total = plan.pages.length + (plan.includeMedia ? plan.audio.length : 0);
  const tick = () => onProgress(++done, total);
  const guard = () => { if (signal.aborted) throw aborted(); };
  onProgress(0, total);

  /** Fetch+store unless already present; returns bytes newly stored (0 if it was there). */
  const fetchOne = async (raw: string): Promise<{ bytes: number; text?: string }> => {
    const u = offlineUrl(raw);
    const key = abs(u);
    if (existing.has(key) || added.includes(key)) {
      if (u.startsWith("/_next/static/")) return { bytes: 0 };
      const hit = await cache.match(key);
      return { bytes: hit ? (await hit.clone().blob()).size : 0 };
    }
    const r = await putUrl(u, signal);
    added.push(key);
    return r;
  };

  try {
    for (const page of plan.pages) {
      guard();
      const r = await fetchOne(page);
      bytes += r.bytes; urls.push(page); tick();
      if (!r.text) continue;
      const a = extractAssets(r.text, location.origin);
      const extra = [...a.statics.map((u) => ({ u, shared: true })), ...(plan.includeMedia ? [...a.images, ...a.audio].map((u) => ({ u, shared: false })) : [])];
      total += extra.length; onProgress(done, total);
      for (const { u, shared } of extra) {
        guard();
        const fresh = !existing.has(abs(u));
        try {
          const x = await fetchOne(u);
          if (shared) { if (fresh) sharedNew.push(u); } else { bytes += x.bytes; urls.push(u); }
        } catch { guard(); skipped++; }
        tick();
      }
    }
    if (plan.includeMedia) {
      for (const a of plan.audio) {
        guard();
        try { const x = await fetchOne(a); bytes += x.bytes; urls.push(offlineUrl(a)); } catch { guard(); skipped++; }
        tick();
      }
    }
  } catch (e) {
    for (const u of added) await cache.delete(u).catch(() => false); // a cancelled/failed download leaves nothing behind
    throw e;
  }
  const record: DownloadRecord = { id: plan.id, kind: plan.kind, title: plan.title, urls: [...new Set(urls)], bytes, savedAt: Date.now() };
  await idbPut("downloads", record);
  if (sharedNew.length) {
    const prev = (await listRecords()).find((r) => r.id === SHARED_RECORD_ID);
    await idbPut("downloads", { id: SHARED_RECORD_ID, kind: "shared", title: "shared", urls: [...new Set([...(prev?.urls ?? []), ...sharedNew])], bytes: 0, savedAt: Date.now() } satisfies DownloadRecord);
  }
  return { record, skipped };
}

export async function removeRecord(id: string): Promise<void> {
  const all = await listRecords();
  const rec = all.find((r) => r.id === id);
  if (!rec) return;
  const cache = await caches.open(SAVED_CACHE);
  for (const u of urlsToDelete(rec, all)) await cache.delete(abs(u));
  await idbDelete("downloads", id);
}

export async function removeAll(): Promise<void> {
  await caches.delete(SAVED_CACHE);
  await idbClear("downloads");
}

export async function saveAudioOnly(src: string, title: string, signal?: AbortSignal): Promise<DownloadRecord> {
  const url = offlineUrl(src);
  const cache = await caches.open(SAVED_CACHE);
  const { bytes } = await putUrl(url, signal);
  void cache;
  const rec: DownloadRecord = { id: `audio:${url}`, kind: "audio", title, urls: [url], bytes, savedAt: Date.now() };
  await idbPut("downloads", rec);
  return rec;
}

export async function hasSavedUrl(url: string): Promise<boolean> {
  if (!hasCacheApi()) return false;
  return !!(await (await caches.open(SAVED_CACHE)).match(abs(offlineUrl(url)), { ignoreVary: true }));
}
