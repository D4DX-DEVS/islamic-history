import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { chunk, enqueue, flush, type Op, type OutboxStore } from "./outbox";
import { SAVED_CACHE } from "./constants";
import { estimateTotal, formatBytes, usagePercent, withExpectedImages, HEURISTIC_BYTES } from "./size-estimate";
import { extractAssets, offlineUrl, urlsToDelete, type DownloadRecord } from "./downloads";

// Load public/sw.js (plain script) without a worker: its helpers are exported through module.exports.
type SW = {
  CACHE: Record<string, string>; LIMITS: Record<string, number>;
  classify(u: string, i: object): string; canonicalMedia(u: string): string | null; parseRange(h: string | null, size: number): { type: string; start?: number; end?: number };
  rangeResponseInfo(h: string | null, size: number, t?: string): { status: number; headers: Record<string, string>; start: number; end: number };
  isCacheableResponse(r: object, k: string): boolean; trimKeys(k: string[], m: number): string[]; cachesToDelete(n: string[]): string[];
};
function loadSw(): SW {
  const src = readFileSync(path.resolve(__dirname, "../../../public/sw.js"), "utf8");
  const mod = { exports: {} as unknown };
  new Function("module", "self", "caches", src)(mod, undefined, undefined);
  return mod.exports as SW;
}
const sw = loadSw();
const O = "https://x.test";
const nav = { method: "GET", mode: "navigate", destination: "document", origin: O };
const res = (o: { status?: number; type?: string; redirected?: boolean; h?: Record<string, string> }) => ({ status: o.status ?? 200, type: o.type ?? "basic", redirected: !!o.redirected, headers: { get: (k: string) => o.h?.[k.toLowerCase()] ?? null } });

describe("sw range handling", () => {
  it("parses ranges", () => {
    expect(sw.parseRange(null, 100)).toEqual({ type: "none" });
    expect(sw.parseRange("bytes=0-", 100)).toEqual({ type: "partial", start: 0, end: 99 });
    expect(sw.parseRange("bytes=10-19", 100)).toEqual({ type: "partial", start: 10, end: 19 });
    expect(sw.parseRange("bytes=90-500", 100)).toEqual({ type: "partial", start: 90, end: 99 });
    expect(sw.parseRange("bytes=-10", 100)).toEqual({ type: "partial", start: 90, end: 99 });
    expect(sw.parseRange("bytes=100-", 100).type).toBe("invalid");
    expect(sw.parseRange("bytes=20-10", 100).type).toBe("invalid");
    expect(sw.parseRange("bytes=-0", 100).type).toBe("invalid");
    expect(sw.parseRange("bytes=0-1,5-9", 100).type).toBe("none");
  });
  it("builds 206 / 200 / 416 info", () => {
    const p = sw.rangeResponseInfo("bytes=100-199", 1000, "audio/mpeg");
    expect(p).toMatchObject({ status: 206, start: 100, end: 199 });
    expect(p.headers["Content-Range"]).toBe("bytes 100-199/1000");
    expect(p.headers["Content-Length"]).toBe("100");
    expect(sw.rangeResponseInfo(null, 1000, "audio/mpeg")).toMatchObject({ status: 200, start: 0, end: 999 });
    const bad = sw.rangeResponseInfo("bytes=2000-", 1000);
    expect(bad.status).toBe(416);
    expect(bad.headers["Content-Range"]).toBe("bytes */1000");
  });
});

describe("sw cache policy", () => {
  it("caches public pages, static assets, images, audio", () => {
    expect(sw.classify(`${O}/articles/hijra`, nav)).toBe("page");
    expect(sw.classify(`${O}/eras/seerah`, nav)).toBe("page");
    expect(sw.classify(`${O}/_next/static/chunks/a.js`, { ...nav, mode: "no-cors", destination: "script" })).toBe("static");
    expect(sw.classify(`${O}/_next/image?url=%2Fmedia%2Fa.jpg&w=640&q=75`, { ...nav, mode: "no-cors", destination: "image" })).toBe("image");
    expect(sw.classify(`${O}/media/abc.mp3`, { ...nav, mode: "no-cors", destination: "audio" })).toBe("audio");
    expect(sw.classify(`${O}/media/abc.jpg`, { ...nav, mode: "no-cors", destination: "image" })).toBe("image");
  });
  it("never caches private areas, non-GET, cross-origin, RSC/fetch, video", () => {
    for (const p of ["/admin", "/admin/articles", "/api/flags", "/sign-in", "/sign-up", "/library", "/settings", "/search", "/auth/callback"])
      expect(sw.classify(`${O}${p}`, nav), p).toBe("skip");
    expect(sw.classify(`${O}/articles/x`, { ...nav, method: "POST" })).toBe("skip");
    expect(sw.classify("https://other.test/articles/x", nav)).toBe("skip");
    expect(sw.classify(`${O}/articles/x`, { ...nav, mode: "cors", destination: "" })).toBe("skip");
    expect(sw.classify(`${O}/media/v.mp4`, { ...nav, mode: "no-cors", destination: "video" })).toBe("skip");
    expect(sw.classify(`${O}/administrator`, nav)).toBe("page"); // prefix match is path-segment aware
  });
  it("accepts only plain 200 same-origin responses", () => {
    expect(sw.isCacheableResponse(res({ h: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" } }), "page")).toBe(true);
    expect(sw.isCacheableResponse(res({ h: { "content-type": "application/json" } }), "page")).toBe(false);
    expect(sw.isCacheableResponse(res({ status: 404, h: { "content-type": "text/html" } }), "page")).toBe(false);
    expect(sw.isCacheableResponse(res({ status: 206 }), "audio")).toBe(false);
    expect(sw.isCacheableResponse(res({ type: "opaque" }), "static")).toBe(false);
    expect(sw.isCacheableResponse(res({ type: "cors" }), "static")).toBe(false);
    expect(sw.isCacheableResponse(res({ redirected: true }), "static")).toBe(false);
    expect(sw.isCacheableResponse(res({ h: { "cache-control": "no-store" } }), "static")).toBe(false);
    expect(sw.isCacheableResponse(res({ h: { "cache-control": "public, max-age=31536000, immutable" } }), "static")).toBe(true);
  });
  it("trims oldest first and cleans only stale app caches", () => {
    expect(sw.trimKeys(["a", "b", "c", "d"], 3)).toEqual(["a"]);
    expect(sw.trimKeys(["a"], 3)).toEqual([]);
    expect(sw.cachesToDelete(["ih-pages-v0", sw.CACHE.pages, sw.CACHE.saved, "other-app", "ih-static-v1"])).toEqual(["ih-pages-v0"]);
  });
  it("keeps the saved cache name in sync with the client", () => {
    expect(sw.CACHE.saved).toBe(SAVED_CACHE);
  });
});

describe("size estimate", () => {
  it("is exact when every size is known", () => {
    expect(estimateTotal([{ url: "a", kind: "page", bytes: 1000 }, { url: "b", kind: "audio", bytes: 5000 }])).toEqual({ bytes: 6000, exact: true, unknown: 0 });
  });
  it("falls back to heuristics and says so", () => {
    const e = estimateTotal([{ url: "a", kind: "page", bytes: null }, { url: "b", kind: "audio", bytes: 100 }]);
    expect(e).toEqual({ bytes: HEURISTIC_BYTES.page + 100, exact: false, unknown: 1 });
  });
  it("adds expected images only when media is included", () => {
    expect(withExpectedImages([], 3, false)).toHaveLength(0);
    expect(estimateTotal(withExpectedImages([], 3, true)).bytes).toBe(3 * HEURISTIC_BYTES.image);
  });
  it("formats and computes usage", () => {
    expect(formatBytes(0)).toBe("0 KB");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
    expect(formatBytes(50 * 1024 * 1024)).toBe("50 MB");
    expect(usagePercent(50, 200)).toBe(25);
    expect(usagePercent(5, 0)).toBe(0);
    expect(usagePercent(500, 200)).toBe(100);
  });
});

describe("download helpers", () => {
  const rec = (id: string, urls: string[]): DownloadRecord => ({ id, kind: "era", title: id, urls, bytes: 0, savedAt: 0 });
  it("only deletes URLs no other record uses", () => {
    expect(urlsToDelete(rec("a", ["/x", "/y"]), [rec("a", []), rec("b", ["/y"])])).toEqual(["/x"]);
  });
  it("extracts same-origin assets from HTML", () => {
    const html = `<link href="/_next/static/css/a.css"><script src="/_next/static/chunks/b.js"></script><img src="/media/p.jpg"><img srcset="/_next/image?url=%2Fmedia%2Fq.jpg&amp;w=640&amp;q=75 1x"><audio src="/media/n.mp3"></audio><img src="https://evil.test/x.jpg"><a href="/articles/z">z</a>`;
    const a = extractAssets(html, "https://x.test");
    expect(a.statics).toEqual(["/_next/static/css/a.css", "/_next/static/chunks/b.js"]);
    expect(a.images).toEqual(["/media/p.jpg", "/_next/image?url=%2Fmedia%2Fq.jpg&w=640&q=75"]);
    expect(a.audio).toEqual(["/media/n.mp3"]);
  });
  it("maps media-library files on the CDN to their /media path (offline copies are always same-origin)", () => {
    const k = "0123456789abcdef0123456789abcdef";
    const html = `<img src="https://ih.sgp1.cdn.digitaloceanspaces.com/ih/${k}.jpg"><audio src="https://ih.sgp1.cdn.digitaloceanspaces.com/ih/${k}.mp3"></audio><img src="https://evil.test/x.jpg">`;
    const a = extractAssets(html, "https://x.test");
    expect(a.images).toEqual([`/media/${k}.jpg`]);
    expect(a.audio).toEqual([`/media/${k}.mp3`]);
    expect(offlineUrl(`https://cdn.test/ih/${k}.mp3`)).toBe(`/media/${k}.mp3`);
    expect(offlineUrl("/articles/x")).toBe("/articles/x");
  });
  it("service worker answers CDN media from the /media cache key and still skips other cross-origin requests", () => {
    const k = "0123456789abcdef0123456789abcdef";
    const nav = { method: "GET", mode: "no-cors", origin: O };
    expect(sw.classify(`https://cdn.test/ih/${k}.jpg`, { ...nav, destination: "image" })).toBe("cdn-image");
    expect(sw.classify(`https://cdn.test/ih/${k}-t.webp`, { ...nav, destination: "image" })).toBe("cdn-image");
    expect(sw.classify(`https://cdn.test/ih/${k}.mp3`, { ...nav, destination: "audio" })).toBe("cdn-audio");
    expect(sw.classify(`https://cdn.test/ih/${k}.mp4`, { ...nav, destination: "video" })).toBe("skip");
    expect(sw.classify("https://cdn.test/ih/photo.jpg", { ...nav, destination: "image" })).toBe("skip");
    expect(sw.classify(`https://cdn.test/ih/${k}.jpg`, { ...nav, method: "POST", destination: "image" })).toBe("skip");
    expect(sw.canonicalMedia(`https://cdn.test/ih/${k}.jpg`)).toBe(`/media/${k}.jpg`);
  });
});

function memStore(): OutboxStore & { ops: Map<string, Op> } {
  const ops = new Map<string, Op>();
  return { ops, all: async () => [...ops.values()], put: async (o) => void ops.set(o.key, o), remove: async (k) => void ops.delete(k) };
}

describe("outbox", () => {
  it("collapses repeated bookmark toggles to the latest state and keeps quiz attempts", async () => {
    const s = memStore();
    await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: "a", desired: true }, 1);
    await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: "a", desired: false }, 2);
    await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: "b", desired: true }, 3);
    await enqueue(s, { kind: "quiz", quizSlug: "q", score: 1, total: 3 }, 4);
    await enqueue(s, { kind: "quiz", quizSlug: "q", score: 2, total: 3 }, 5);
    const all = await s.all();
    expect(all).toHaveLength(4);
    expect(all.find((o) => o.kind === "bookmark" && o.slug === "a")).toMatchObject({ desired: false });
  });
  it("progress never regresses in the queue", async () => {
    const s = memStore();
    await enqueue(s, { kind: "progress", slug: "a", percent: 40, completed: false }, 1);
    await enqueue(s, { kind: "progress", slug: "a", percent: 80, completed: false }, 2);
    expect(await s.all()).toHaveLength(1);
  });
  it("chunks at 100", () => {
    expect(chunk(Array.from({ length: 250 }, (_, i) => i)).map((c) => c.length)).toEqual([100, 100, 50]);
  });
  it("flush removes ok and permanently invalid ops, keeps the rest", async () => {
    const s = memStore();
    const a = await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: "a", desired: true }, 1);
    const b = await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: "gone", desired: true }, 2);
    const c = await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: "c", desired: true }, 3);
    const r = await flush(s, async () => ({ ok: true, results: [{ key: a.key, ok: true }, { key: b.key, ok: false, code: "NOT_FOUND" }, { key: c.key, ok: false, code: "SERVER_ERROR" }] }));
    expect(r).toEqual({ sent: 2, remaining: 1 });
    expect([...s.ops.keys()]).toEqual([c.key]);
  });
  it("flush keeps everything on sign-in required or network failure", async () => {
    const s = memStore();
    await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: "a", desired: true }, 1);
    expect((await flush(s, async () => ({ ok: false, code: "SIGN_IN_REQUIRED" }))).stopped).toBe("SIGN_IN_REQUIRED");
    expect((await flush(s, async () => { throw new Error("offline"); })).stopped).toBe("NETWORK");
    expect(s.ops.size).toBe(1);
  });
  it("sends batches of at most 100 oldest first", async () => {
    const s = memStore();
    for (let i = 0; i < 230; i++) await enqueue(s, { kind: "bookmark", target: "ARTICLE", slug: `s${i}`, desired: true }, i);
    const sizes: number[] = [];
    await flush(s, async (ops) => { sizes.push(ops.length); return { ok: true, results: ops.map((o) => ({ key: o.key, ok: true })) }; });
    expect(sizes).toEqual([100, 100, 30]);
    expect(s.ops.size).toBe(0);
  });
});
