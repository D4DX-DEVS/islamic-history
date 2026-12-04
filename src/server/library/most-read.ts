import { db } from "@/lib/db";

/** Aggregate only: article counts from ReadingHistory (users who opted out are never recorded). */
export async function mostRead(since: Date, take = 5) {
  const g = await db.readingHistory.groupBy({ by: ["articleId"], where: { readAt: { gte: since } }, _count: { _all: true }, orderBy: [{ _count: { articleId: "desc" } }, { articleId: "asc" }], take });
  const arts = await db.article.findMany({ where: { id: { in: g.map((x) => x.articleId) } }, select: { id: true, slug: true, translations: { where: { lang: "ml" }, select: { title: true } } } });
  return g.map((x) => { const a = arts.find((y) => y.id === x.articleId); return { id: x.articleId, slug: a?.slug ?? "", title: a?.translations[0]?.title ?? a?.slug ?? "(deleted)", reads: x._count._all }; });
}
