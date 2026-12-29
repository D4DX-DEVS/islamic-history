import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// guard.ts pulls in next-auth via session.ts, which cannot load outside Next; the core functions never call it.
vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));
import { articleFromSubheading } from "@/lib/books/article-body";
import { getBookChapter } from "@/lib/books/repo";
import { getTimeline } from "@/lib/content/repo";
import { db } from "@/lib/db";
import { saveChapter, saveLinks, saveSubheading } from "./books";
import type { CmsActor } from "./guard";
import type { Prisma } from "@prisma/client";

const RUN = `itper${Date.now()}`;
const STARTED = new Date();
let editor: CmsActor, bookId = "", chapterId = "", eraId = "", personId = "", articleId = "";

beforeAll(async () => {
  const u = await db.user.findUniqueOrThrow({ where: { email: "editor@local.test" } });
  editor = { id: u.id, role: u.adminRole! };
  bookId = (await db.book.create({ data: { slug: RUN, titleMl: `${RUN} ഗ്രന്ഥം`, published: true } })).id;
  eraId = (await db.era.create({ data: { slug: RUN, nameMl: RUN, nameEn: RUN } })).id;
  personId = (await db.person.create({ data: { slug: RUN, nameMl: RUN, nameEn: RUN, category: "SCHOLAR" } })).id;
  const topic = await db.topic.create({ data: { slug: RUN, eraId, nameMl: RUN, nameEn: RUN } });
  articleId = (await db.article.create({ data: { slug: RUN, eraId, topicId: topic.id, status: "PUBLISHED", publishedAt: STARTED } })).id;
  await db.articleTranslation.create({ data: { articleId, lang: "ml", title: "എ", keyPoints: [], body: articleFromSubheading("പഴയ വാചകം", []) as unknown as Prisma.InputJsonValue } });
});
afterAll(async () => {
  await db.timelineItem.deleteMany({ where: { eraId } });
  await db.book.deleteMany({ where: { slug: RUN } });
  await db.article.deleteMany({ where: { slug: RUN } });
  await db.topic.deleteMany({ where: { slug: RUN } });
  await db.person.deleteMany({ where: { slug: RUN } });
  await db.era.deleteMany({ where: { slug: RUN } });
  await db.auditLog.deleteMany({ where: { actorId: editor.id, action: { startsWith: "book." }, createdAt: { gte: STARTED } } });
  await db.$disconnect();
});

const body = async () => JSON.stringify((await db.articleTranslation.findFirstOrThrow({ where: { articleId, lang: "ml" } })).body);

describe("book periods and linked records", () => {
  it("saves a chapter's years, outline and people, and rejects years in the wrong order", async () => {
    const r = await saveChapter(editor, bookId, null, { number: 1, nameMl: "ഒന്ന്", summary: "ചുരുക്കം", startHijri: 11, endHijri: 40, startGreg: 632, endGreg: 660, published: true });
    expect(r).toMatchObject({ ok: true });
    const c = await db.bookChapter.findFirstOrThrow({ where: { bookId, number: 1 } });
    chapterId = c.id;
    expect(c).toMatchObject({ summary: "ചുരുക്കം", startHijri: 11, endGreg: 660 });
    expect(await saveLinks(editor, { bookId, chapterId }, { personIds: [personId, personId] })).toMatchObject({ ok: true });
    expect((await db.bookChapter.findUniqueOrThrow({ where: { id: chapterId } })).personIds).toEqual([personId]);
    expect(await saveChapter(editor, bookId, null, { number: 2, nameMl: "രണ്ട്", startHijri: 40, endHijri: 11 })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect((await getBookChapter(RUN, 1))?.years).toMatchObject({ startHijri: 11, endHijri: 40, startGreg: 632, endGreg: 660 });
  });

  it("keeps the linked article in step with its sub-heading, unless the article was edited on its own", async () => {
    const s = await db.bookSubheading.create({ data: { chapterId, sortOrder: 0, headingMl: "എ", body: "പഴയ വാചകം", articleId } });
    expect(await saveSubheading(editor, bookId, chapterId, s.id, { headingMl: "എ", body: "പുതിയ വാചകം", startGreg: 640 })).toMatchObject({ ok: true });
    expect(await db.bookSubheading.findUnique({ where: { id: s.id } })).toMatchObject({ articleId, startGreg: 640 });
    expect(await body()).toContain("പുതിയ വാചകം");
    const own = articleFromSubheading("ലേഖനത്തിൽ മാത്രം", []) as unknown as Prisma.InputJsonValue;
    await db.articleTranslation.updateMany({ where: { articleId }, data: { body: own } });
    expect(await saveSubheading(editor, bookId, chapterId, s.id, { headingMl: "എ", body: "മൂന്നാം വാചകം" })).toMatchObject({ ok: true });
    expect(await body()).toContain("ലേഖനത്തിൽ മാത്രം");
  });

  it("places a timeline item that has only a Gregorian year among the Hijri ones", async () => {
    const add = (titleMl: string, yearHijri: number | null, yearGreg: number | null) => db.timelineItem.create({ data: { eraId, titleMl, yearHijri, yearGreg, type: "OTHER" } });
    await add("c", null, 1610); await add("b", 132, 750); await add("a", null, 571); await add("bb", null, 751);
    expect((await getTimeline({ eraSlug: RUN })).map((t) => t.name.ml)).toEqual(["a", "b", "bb", "c"]);
  });
});
