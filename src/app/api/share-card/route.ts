import { clientIp } from "@/server/client-ip";
import { ImageResponse } from "next/og";
import { createElement } from "react";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { getArticle } from "@/lib/content/repo";
import { env } from "@/lib/env";
import { articleTextChunks, forCard, hasMalayalam, SITE_NAME, validateShareQuote } from "@/lib/seo";
import { rateLimit } from "@/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Query = z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/), q: z.string().max(2000).optional() });

// satori has NO Indic shaping: Malayalam pre-base vowel signs (e, ee, ai, o, oo, au) land after the wrong consonant.
// So this route draws Latin text only (English title/excerpt) plus the brand wordmark (no pre-base vowels: verified).
// Malayalam cards are drawn in the browser by src/lib/share/canvas-card.ts after /api/share-card/validate.
// satori needs raw font buffers (woff/ttf/otf, not woff2). Several files under one family give per-glyph fallback (Malayalam + Latin).
const FONT_FILES = [
  ["malayalam", 400], ["malayalam", 700], ["latin", 400], ["latin", 700], ["latin-ext", 400],
] as const;
let fontsPromise: Promise<{ name: string; data: Buffer; weight: 400 | 700; style: "normal" }[]> | null = null;
function loadFonts() {
  fontsPromise ??= Promise.all(
    FONT_FILES.map(async ([subset, weight]) => ({
      name: "NotoSerifMl",
      data: await readFile(path.join(process.cwd(), "node_modules/@fontsource/noto-serif-malayalam/files", `noto-serif-malayalam-${subset}-${weight}-normal.woff`)),
      weight: weight as 400 | 700,
      style: "normal" as const,
    })),
  ).catch((e) => { fontsPromise = null; throw e; });
  return fontsPromise;
}

const json = (status: number, error: string) => Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: Request) {
  const ip = clientIp(req.headers);
  if (!rateLimit(`share-card:${ip}`, 30, 60_000)) return json(429, "RATE_LIMITED");

  const sp = new URL(req.url).searchParams;
  const parsed = Query.safeParse({ slug: sp.get("slug") ?? "", q: sp.get("q") ?? undefined });
  if (!parsed.success) return json(400, "BAD_REQUEST");

  if (parsed.data.q && hasMalayalam(parsed.data.q)) return json(422, "malayalam_client_render");

  const article = await getArticle(parsed.data.slug); // published only
  if (!article) return json(404, "NOT_FOUND");

  let quote: string | null = null;
  if (parsed.data.q !== undefined && parsed.data.q.trim() !== "") {
    const check = validateShareQuote(parsed.data.q, articleTextChunks(article));
    if (!check.ok) return json(400, check.reason); // cannot be used to forge quotations
    quote = check.quote;
  }

  let fonts;
  try { fonts = await loadFonts(); } catch { return json(500, "FONT_UNAVAILABLE"); }

  const host = env.APP_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "");
  const qSize = !quote ? 0 : quote.length > 220 ? 38 : quote.length > 140 ? 46 : quote.length > 70 ? 54 : 64;
  const titleEn = hasMalayalam(article.title.en) ? "" : article.title.en.trim();
  const titleSize = quote ? 44 : 72;

  const div = (style: Record<string, string | number>, ...children: unknown[]) => createElement("div", { style: { display: "flex", ...style } }, ...(children as never[]));
  const tree = div(
    { width: "100%", height: "100%", flexDirection: "column", justifyContent: "space-between", background: "#FDF3DF", padding: 72, fontFamily: "NotoSerifMl", color: "#3A2214", borderTop: "24px solid #E59A33" },
    div({ flexDirection: "column" }, div({ fontSize: 34, color: "#8F5410", fontWeight: 700 }, forCard(SITE_NAME)), div({ marginTop: 12, width: 160, height: 6, background: "#E59A33" })),
    div(
      { flexDirection: "column" },
      quote ? div({ fontSize: qSize, lineHeight: 1.5, marginBottom: 40 }, forCard(`“${quote}”`)) : null,
      titleEn ? div({ fontSize: titleSize, fontWeight: 700, lineHeight: 1.4, color: quote ? "#6A4A32" : "#3A2214" }, titleEn) : div({ fontSize: 56, fontWeight: 700, lineHeight: 1.4 }, "Islamic History"),
    ),
    div({ fontSize: 30, color: "#6A4A32" }, host),
  );
  const img = new ImageResponse(tree as never, { width: 1080, height: 1080, fonts });
  img.headers.set("Cache-Control", "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800");
  return img;
}
