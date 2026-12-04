import { clientIp } from "@/server/client-ip";
import { z } from "zod";
import { getArticle } from "@/lib/content/repo";
import { articleTextChunks, validateShareQuote } from "@/lib/seo";
import { env } from "@/lib/env";
import { rateLimit } from "@/server/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Query = z.object({ slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/), q: z.string().max(2000) });
const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Lightweight check used before the browser draws a share card: the excerpt must appear in the published article (FR-57). */
export async function GET(req: Request) {
  const ip = clientIp(req.headers);
  if (!rateLimit(`share-card-validate:${ip}`, 60, 60_000)) return json(429, { ok: false, error: "RATE_LIMITED" });
  const sp = new URL(req.url).searchParams;
  const parsed = Query.safeParse({ slug: sp.get("slug") ?? "", q: sp.get("q") ?? "" });
  if (!parsed.success) return json(400, { ok: false, error: "BAD_REQUEST" });
  const article = await getArticle(parsed.data.slug); // published only
  if (!article) return json(404, { ok: false, error: "NOT_FOUND" });
  const check = validateShareQuote(parsed.data.q, articleTextChunks(article));
  if (!check.ok) return json(400, { ok: false, error: check.reason });
  return json(200, { ok: true, quote: check.quote, title: { ml: article.title.ml, en: article.title.en }, host: env.APP_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "") });
}
