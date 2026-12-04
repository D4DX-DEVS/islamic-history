import { db } from "@/lib/db";
import { LIMITS } from "./schemas";

type Fail = { ok: false; code: "NOT_FOUND" | "LIMIT" };
const titleOf = (t: { lang: string; title: string }[], fb: string) => {
  const ml = t.find((x) => x.lang === "ml")?.title, en = t.find((x) => x.lang === "en")?.title;
  return { ml: ml || en || fb, en: en || ml || fb };
};

export type ListView = { id: string; name: string; createdAt: Date; items: { slug: string; title: { ml: string; en: string }; addedAt: Date }[] };

export async function getLists(userId: string): Promise<ListView[]> {
  const rows = await db.readingList.findMany({
    where: { userId }, orderBy: { createdAt: "asc" },
    include: { items: { orderBy: { addedAt: "desc" }, include: { article: { select: { slug: true, status: true, translations: { select: { lang: true, title: true } } } } } } },
  });
  return rows.map((l) => ({
    id: l.id, name: l.name, createdAt: l.createdAt,
    items: l.items.filter((i) => i.article.status === "PUBLISHED").map((i) => ({ slug: i.article.slug, title: titleOf(i.article.translations, i.article.slug), addedAt: i.addedAt })),
  }));
}

export async function createList(userId: string, name: string): Promise<{ ok: true; id: string } | Fail> {
  if ((await db.readingList.count({ where: { userId } })) >= LIMITS.maxLists) return { ok: false, code: "LIMIT" };
  return { ok: true, id: (await db.readingList.create({ data: { userId, name } })).id };
}
export async function renameList(userId: string, id: string, name: string): Promise<{ ok: true } | Fail> {
  return (await db.readingList.updateMany({ where: { id, userId }, data: { name } })).count ? { ok: true } : { ok: false, code: "NOT_FOUND" };
}
export async function deleteList(userId: string, id: string): Promise<{ ok: true } | Fail> {
  return (await db.readingList.deleteMany({ where: { id, userId } })).count ? { ok: true } : { ok: false, code: "NOT_FOUND" };
}
export async function addToList(userId: string, listId: string, slug: string): Promise<{ ok: true } | Fail> {
  const list = await db.readingList.findFirst({ where: { id: listId, userId }, select: { id: true } });
  const a = await db.article.findFirst({ where: { slug, status: "PUBLISHED" }, select: { id: true } });
  if (!list || !a) return { ok: false, code: "NOT_FOUND" };
  if ((await db.readingListItem.count({ where: { listId } })) >= LIMITS.maxItemsPerList) return { ok: false, code: "LIMIT" };
  await db.readingListItem.upsert({ where: { listId_articleId: { listId, articleId: a.id } }, update: {}, create: { listId, articleId: a.id } });
  return { ok: true };
}
export async function removeFromList(userId: string, listId: string, slug: string): Promise<{ ok: true } | Fail> {
  const n = await db.readingListItem.deleteMany({ where: { listId, list: { userId }, article: { slug } } });
  return n.count ? { ok: true } : { ok: false, code: "NOT_FOUND" };
}
/** Lists with a flag saying whether the article is in each (for the Add-to-list popover). */
export async function listsForArticle(userId: string, slug: string) {
  const rows = await db.readingList.findMany({ where: { userId }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, items: { where: { article: { slug } }, select: { listId: true } } } });
  return rows.map((l) => ({ id: l.id, name: l.name, has: l.items.length > 0 }));
}
