import { db } from "@/lib/db";
import { isSafeKey, parseRange } from "@/lib/media-types";
import { getStorage } from "@/server/storage";

export const runtime = "nodejs";

const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "public, max-age=31536000, immutable", // names are random and content never changes under a name
  "Accept-Ranges": "bytes",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-site",
};

async function serve(req: Request, ctx: { params: Promise<{ path: string[] }> }, withBody: boolean) {
  const { path } = await ctx.params;
  if (path.length !== 1 || !isSafeKey(path[0])) return new Response("Not found", { status: 404 }); // also rejects any traversal attempt
  const key = path[0];
  // Same-origin fallback for every stored `/media/<key>` URL (old links, article embeds, offline downloads): streams from Spaces when
  // configured, else from ./.uploads. Public pages normally load the CDN URL instead (src/lib/media-url.ts).
  // Content-Type comes from the stored record (a thumbnail has none of its own: it is always webp, owned by the original image).
  const isThumb = key.includes("-t.");
  const type = isThumb
    ? (await db.media.findFirst({ where: { kind: "IMAGE", url: { startsWith: `/media/${key.slice(0, 32)}.` } }, select: { id: true } })) ? "image/webp" : null
    : (await db.media.findFirst({ where: { url: `/media/${key}` }, select: { mimeType: true } }))?.mimeType ?? null;
  if (!type) return new Response("Not found", { status: 404 });

  const store = getStorage();
  const st = await store.stat(key);
  if (!st) return new Response("Not found", { status: 404 });

  const r = parseRange(req.headers.get("range"), st.size);
  if (r.type === "invalid") return new Response(null, { status: 416, headers: { ...HEADERS, "Content-Range": `bytes */${st.size}` } });
  if (r.type === "partial") {
    const len = r.end - r.start + 1;
    const h = { ...HEADERS, "Content-Type": type, "Content-Length": String(len), "Content-Range": `bytes ${r.start}-${r.end}/${st.size}` };
    return new Response(withBody ? await store.read(key, { start: r.start, end: r.end }) : null, { status: 206, headers: h });
  }
  return new Response(withBody ? await store.read(key) : null, { status: 200, headers: { ...HEADERS, "Content-Type": type, "Content-Length": String(st.size) } });
}

export const GET = (req: Request, ctx: { params: Promise<{ path: string[] }> }) => serve(req, ctx, true);
export const HEAD = (req: Request, ctx: { params: Promise<{ path: string[] }> }) => serve(req, ctx, false);
