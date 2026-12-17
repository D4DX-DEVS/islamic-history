import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// guard.ts pulls in next-auth via session.ts, which cannot load outside Next; the core functions never call it.
vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));
import { db } from "@/lib/db";
import { getBookCitations, getBookLinks, getChapterLinks } from "@/lib/books/links";
import { getLinksForEdit, linkOptions, saveLinks } from "./books";
import type { CmsActor } from "./guard";

const RUN = `itbl${Date.now()}`;
const STARTED = new Date();
let editor: CmsActor, translator: CmsActor;
const ids = { book: "", chapter: "", hiddenChapter: "", era: "", hiddenEra: "", article: "", draft: "", place: "", event: "", timeline: "", eventTimeline: "", map: "" };

beforeAll(async () => {
  const get = async (n: string) => { const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@local.test` } }); return { id: u.id, role: u.adminRole! }; };
  editor = await get("editor");
  translator = await get("translator");
  ids.era = (await db.era.create({ data: { slug: `${RUN}-era`, nameMl: "കാലം", nameEn: `${RUN} Era`, published: true } })).id;
  ids.hiddenEra = (await db.era.create({ data: { slug: `${RUN}-era2`, nameMl: "മറ്റൊരു കാലം", nameEn: `${RUN} Hidden`, published: false } })).id;
  const art = (slug: string, status: "PUBLISHED" | "DRAFT") => db.article.create({ data: { slug, eraId: ids.era, status, translations: { create: [{ lang: "ml", title: `${slug} ലേഖനം` }, { lang: "en", title: `${slug} article` }] } } });
  ids.article = (await art(`${RUN}-pub`, "PUBLISHED")).id;
  ids.draft = (await art(`${RUN}-draft`, "DRAFT")).id;
  ids.place = (await db.place.create({ data: { slug: `${RUN}-place`, nameMl: "മദീന", nameEn: `${RUN} Madinah` } })).id;
  ids.event = (await db.event.create({ data: { slug: `${RUN}-event`, nameMl: "ഹിജ്റ", nameEn: `${RUN} Hijra`, eraId: ids.era, yearHijri: 1 } })).id;
  ids.timeline = (await db.timelineItem.create({ data: { eraId: ids.era, titleMl: "പള്ളി", titleEn: `${RUN} Mosque`, yearHijri: 1 } })).id;
  ids.eventTimeline = (await db.timelineItem.create({ data: { eraId: ids.era, eventId: ids.event, yearHijri: 1 } })).id;
  ids.map = (await db.historicalMap.create({ data: { slug: `${RUN}-map`, nameMl: "ഭൂപടം", nameEn: `${RUN} Map`, eraId: ids.era } })).id;
  ids.book = (await db.book.create({ data: { slug: RUN, titleMl: `${RUN} ഗ്രന്ഥം`, published: true } })).id;
  ids.chapter = (await db.bookChapter.create({ data: { bookId: ids.book, number: 5, nameMl: "മദീന", published: true } })).id;
  ids.hiddenChapter = (await db.bookChapter.create({ data: { bookId: ids.book, number: 6, nameMl: "മറച്ചത്", published: false } })).id;
});

afterAll(async () => {
  await db.book.deleteMany({ where: { slug: RUN } });
  await db.timelineItem.deleteMany({ where: { eraId: { in: [ids.era, ids.hiddenEra] } } });
  await db.historicalMap.deleteMany({ where: { slug: { startsWith: RUN } } });
  await db.event.deleteMany({ where: { slug: { startsWith: RUN } } });
  await db.place.deleteMany({ where: { slug: { startsWith: RUN } } });
  await db.article.deleteMany({ where: { slug: { startsWith: RUN } } });
  await db.era.deleteMany({ where: { slug: { startsWith: RUN } } });
  await db.auditLog.deleteMany({ where: { actorId: editor.id, action: { startsWith: "book." }, createdAt: { gte: STARTED } } }); // this run's test entries (local DB)
  await db.$disconnect();
});

const chapter = () => ({ bookId: ids.book, chapterId: ids.chapter });
const all = () => ({
  eraIds: [ids.era, ids.hiddenEra], articleIds: [ids.article, ids.draft], placeIds: [ids.place], eventIds: [ids.event],
  timelineIds: [ids.timeline, ids.eventTimeline], mapIds: [ids.map],
});

describe("book cross-links", () => {
  it("only roles with entity.edit may link", async () => {
    expect(await saveLinks(translator, chapter(), all())).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });

  it("offers existing records of every kind in the picker", async () => {
    const o = await linkOptions();
    expect(o.eraIds.find((x) => x.value === ids.hiddenEra)?.label).toContain("(hidden)");
    expect(o.articleIds.find((x) => x.value === ids.draft)?.label).toContain("(draft)");
    expect(o.timelineIds.find((x) => x.value === ids.eventTimeline)?.label).toContain(`${RUN} Hijra`);
    for (const k of ["placeIds", "eventIds", "mapIds"] as const) expect(o[k].length).toBeGreaterThan(0);
  });

  it("saves links to a chapter, removing duplicates and keeping the chosen order", async () => {
    const input = { ...all(), placeIds: [ids.place, ids.place], eraIds: [ids.hiddenEra, ids.era, ids.era] };
    expect(await saveLinks(editor, chapter(), input)).toMatchObject({ ok: true, id: ids.chapter });
    const row = await db.bookChapter.findUniqueOrThrow({ where: { id: ids.chapter } });
    expect(row.placeIds).toEqual([ids.place]);
    expect(row.eraIds).toEqual([ids.hiddenEra, ids.era]);
    const e = await getLinksForEdit(chapter());
    expect(e.ok && e.values.timelineIds).toEqual([ids.timeline, ids.eventTimeline]);
    expect(await db.auditLog.count({ where: { action: "book.chapter.links", entityId: ids.chapter, createdAt: { gte: STARTED } } })).toBe(1);
  });

  it("rejects ids that do not name an existing record, and links outside the book", async () => {
    const bad = await saveLinks(editor, chapter(), { ...all(), placeIds: ["nope-not-a-place"] });
    expect(bad).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { placeIds: expect.stringContaining("no longer exists") } });
    // an event id is not a valid place id
    expect(await saveLinks(editor, chapter(), { ...all(), placeIds: [ids.event] })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveLinks(editor, { bookId: "nope", chapterId: ids.chapter }, all())).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect((await db.bookChapter.findUniqueOrThrow({ where: { id: ids.chapter } })).placeIds).toEqual([ids.place]); // unchanged
  });

  it("the chapter page shows only published records, each with its real detail route", async () => {
    const g = await getChapterLinks(RUN, 5);
    expect(g?.era).toEqual([{ href: `/eras/${RUN}-era`, label: { ml: "കാലം", en: `${RUN} Era` } }]); // hidden era dropped
    expect(g?.article.map((a) => a.href)).toEqual([`/articles/${RUN}-pub`]); // draft dropped
    expect(g?.place.map((a) => a.href)).toEqual([`/places/${RUN}-place`]);
    expect(g?.event.map((a) => a.href)).toEqual([`/events/${RUN}-event`]);
    expect(g?.timeline.map((a) => a.href)).toEqual([`/timeline?era=${RUN}-era`, `/events/${RUN}-event`]);
    expect(g?.timeline[1].label.en).toBe(`${RUN} Hijra (1)`);
  });

  it("linked records list the chapter (reverse lookup); hidden chapters and books stay out", async () => {
    await saveLinks(editor, { bookId: ids.book, chapterId: ids.hiddenChapter }, { ...all() });
    expect(await saveLinks(editor, { bookId: ids.book, chapterId: null }, { eraIds: [ids.era] })).toMatchObject({ ok: true, id: ids.book });
    const era = await getBookCitations("era", `${RUN}-era`);
    expect(era.map((c) => c.href)).toEqual([`/books/${RUN}`, `/books/${RUN}/chapters/5`]);
    expect(era[1].chapter?.number).toBe(5);
    for (const [kind, slug] of [["article", `${RUN}-pub`], ["place", `${RUN}-place`], ["event", `${RUN}-event`], ["map", `${RUN}-map`]] as const) {
      expect((await getBookCitations(kind, slug)).map((c) => c.href)).toEqual([`/books/${RUN}/chapters/5`]);
    }
    expect((await getBookLinks(RUN))?.era.map((e) => e.href)).toEqual([`/eras/${RUN}-era`]);
    await db.book.update({ where: { id: ids.book }, data: { published: false } });
    expect(await getBookCitations("place", `${RUN}-place`)).toEqual([]);
    await db.book.update({ where: { id: ids.book }, data: { published: true } });
  });

  it("unlinking removes the link and leaves the record itself untouched", async () => {
    expect(await saveLinks(editor, chapter(), { eraIds: [ids.era] })).toMatchObject({ ok: true });
    const row = await db.bookChapter.findUniqueOrThrow({ where: { id: ids.chapter } });
    expect(row.placeIds).toEqual([]);
    expect(await db.place.count({ where: { id: ids.place } })).toBe(1);
    expect((await getBookCitations("place", `${RUN}-place`)).map((c) => c.href)).not.toContain(`/books/${RUN}/chapters/5`);
  });

  it("a deleted record silently drops out of the page and the editor", async () => {
    await saveLinks(editor, chapter(), { ...all() });
    await db.historicalMap.delete({ where: { id: ids.map } });
    expect((await getChapterLinks(RUN, 5))?.map).toEqual([]);
    const e = await getLinksForEdit(chapter());
    expect(e.ok && e.values.mapIds).toEqual([]);
  });
});
