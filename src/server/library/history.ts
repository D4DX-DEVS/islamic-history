import { db } from "@/lib/db";

export type HistoryItem = { id: string; slug: string; title: { ml: string; en: string }; readAt: Date; percent: number };

export async function listHistory(userId: string, take = 200): Promise<HistoryItem[]> {
  const rows = await db.readingHistory.findMany({
    where: { userId }, orderBy: { readAt: "desc" }, take,
    select: { id: true, readAt: true, articleId: true, article: { select: { slug: true, status: true, translations: { select: { lang: true, title: true } } } } },
  });
  const prog = await db.readingProgress.findMany({ where: { userId, articleId: { in: rows.map((r) => r.articleId) } }, select: { articleId: true, percent: true } });
  return rows.filter((r) => r.article.status === "PUBLISHED").map((r) => {
    const ml = r.article.translations.find((x) => x.lang === "ml")?.title, en = r.article.translations.find((x) => x.lang === "en")?.title;
    return { id: r.id, slug: r.article.slug, title: { ml: ml || en || r.article.slug, en: en || ml || r.article.slug }, readAt: r.readAt, percent: prog.find((p) => p.articleId === r.articleId)?.percent ?? 0 };
  });
}
export async function removeHistory(userId: string, id: string) {
  return (await db.readingHistory.deleteMany({ where: { id, userId } })).count > 0;
}
export async function clearHistory(userId: string) {
  return (await db.readingHistory.deleteMany({ where: { userId } })).count;
}
