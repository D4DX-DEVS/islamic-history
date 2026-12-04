import type { z } from "zod";
import { db } from "@/lib/db";
import { LIMITS, type highlightCreateSchema, type highlightUpdateSchema } from "./schemas";

export type HighlightView = {
  id: string; slug: string; articleTitle: { ml: string; en: string }; lang: "ml" | "en"; text: string; blockId: string | null;
  startOffset: number | null; endOffset: number | null; color: string; note: string | null; createdAt: Date;
};
const sel = { id: true, lang: true, text: true, blockId: true, startOffset: true, endOffset: true, color: true, note: true, createdAt: true, article: { select: { slug: true, translations: { select: { lang: true, title: true } } } } } as const;
type Row = { id: string; lang: "ml" | "en"; text: string; blockId: string | null; startOffset: number | null; endOffset: number | null; color: string; note: string | null; createdAt: Date; article: { slug: string; translations: { lang: string; title: string }[] } };
const view = (r: Row): HighlightView => {
  const ml = r.article.translations.find((x) => x.lang === "ml")?.title, en = r.article.translations.find((x) => x.lang === "en")?.title;
  return { id: r.id, slug: r.article.slug, articleTitle: { ml: ml || en || r.article.slug, en: en || ml || r.article.slug }, lang: r.lang, text: r.text, blockId: r.blockId, startOffset: r.startOffset, endOffset: r.endOffset, color: r.color, note: r.note, createdAt: r.createdAt };
};

export async function createHighlight(userId: string, input: z.infer<typeof highlightCreateSchema>): Promise<{ ok: true; highlight: HighlightView } | { ok: false; code: "NOT_FOUND" | "LIMIT" }> {
  const a = await db.article.findFirst({ where: { slug: input.slug, status: "PUBLISHED" }, select: { id: true } });
  if (!a) return { ok: false, code: "NOT_FOUND" };
  if ((await db.highlight.count({ where: { userId, articleId: a.id } })) >= LIMITS.maxHighlightsPerArticle) return { ok: false, code: "LIMIT" };
  const r = await db.highlight.create({
    data: { userId, articleId: a.id, lang: input.lang, text: input.text, blockId: input.blockId, startOffset: input.startOffset, endOffset: input.endOffset, color: input.color, note: input.note?.trim() || null },
    select: sel,
  });
  return { ok: true, highlight: view(r as Row) };
}
export async function updateHighlight(userId: string, input: z.infer<typeof highlightUpdateSchema>): Promise<{ ok: true } | { ok: false; code: "NOT_FOUND" }> {
  const data: { note?: string | null; color?: string } = {};
  if (input.note !== undefined) data.note = input.note?.trim() || null;
  if (input.color) data.color = input.color;
  const n = await db.highlight.updateMany({ where: { id: input.id, userId }, data });
  return n.count ? { ok: true } : { ok: false, code: "NOT_FOUND" };
}
export async function deleteHighlight(userId: string, id: string): Promise<{ ok: true } | { ok: false; code: "NOT_FOUND" }> {
  return (await db.highlight.deleteMany({ where: { id, userId } })).count ? { ok: true } : { ok: false, code: "NOT_FOUND" };
}
export async function highlightsForArticle(userId: string, slug: string): Promise<HighlightView[]> {
  const rows = await db.highlight.findMany({ where: { userId, article: { slug } }, orderBy: { createdAt: "asc" }, select: sel });
  return (rows as Row[]).map(view);
}
export async function allHighlights(userId: string): Promise<HighlightView[]> {
  const rows = await db.highlight.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 2000, select: sel });
  return (rows as Row[]).map(view);
}
