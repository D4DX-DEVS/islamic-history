import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// guard.ts pulls in next-auth via session.ts, which cannot load outside Next; the core functions never call it.
vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));
import { db } from "@/lib/db";
import { getBook, getBookChapter, getBookIntro, listBooks } from "@/lib/books/repo";
import {
  deleteChapter, deleteFootnote, deleteSubheading, getBookTree, getChapterForEdit, getIntroForEdit, moveSubheading,
  saveChapter, saveFootnote, saveIntro, saveSubheading, saveSubheadingPictures,
} from "./books";
import { deleteMedia, findMediaUsages } from "./media";
import type { CmsActor } from "./guard";

const RUN = `itbk${Date.now()}`;
const STARTED = new Date();
let editor: CmsActor, translator: CmsActor, bookId = "";

beforeAll(async () => {
  const get = async (n: string) => { const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@local.test` } }); return { id: u.id, role: u.adminRole! }; };
  editor = await get("editor");
  translator = await get("translator");
  bookId = (await db.book.create({ data: { slug: RUN, titleMl: `${RUN} ഗ്രന്ഥം`, published: true } })).id;
});
afterAll(async () => {
  await db.book.deleteMany({ where: { slug: RUN } });
  await db.auditLog.deleteMany({ where: { actorId: editor.id, action: { startsWith: "book." }, createdAt: { gte: STARTED } } }); // this run's test entries (local DB)
  await db.$disconnect();
});

describe("book CMS", () => {
  it("only roles with entity.edit may write", async () => {
    expect(await saveIntro(translator, bookId, { titleMl: "ആമുഖം" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await saveChapter(translator, bookId, null, { number: 1, nameMl: "x" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });

  it("creates and updates the introduction separately from chapters", async () => {
    const r = await saveIntro(editor, bookId, { titleMl: "ആമുഖം", body: "--- 1\n\nഒന്ന്[^1]\n\n--- 2\n\nരണ്ട്", signature: "രചയിതാവ്", published: true });
    expect(r.ok).toBe(true);
    const again = await saveIntro(editor, bookId, { titleMl: "ആമുഖം", body: "--- 1\n\nഒന്ന്[^1]", published: true });
    expect(again).toMatchObject({ ok: true, id: (r as { id: string }).id });
    const introId = (r as { id: string }).id;
    expect(await saveFootnote(editor, bookId, { kind: "intro", id: introId }, null, { number: 1, text: "കുറിപ്പ്" })).toMatchObject({ ok: true });
    const e = await getIntroForEdit(bookId);
    expect(e.ok && e.footnotes.length).toBe(1);
    expect(e.ok && e.check).toEqual({ missing: [], unused: [] });
    expect(await db.bookChapter.count({ where: { bookId } })).toBe(0);
  });

  it("validates chapters and keeps chapter numbers unique per book", async () => {
    expect(await saveChapter(editor, bookId, null, { number: 0, nameMl: "x" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveChapter(editor, bookId, null, { number: 1, nameMl: "" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveChapter(editor, bookId, null, { number: 1, nameMl: "ഒന്നാം അധ്യായം", description: "ആമുഖ വാചകം[^5]", published: true })).toMatchObject({ ok: true });
    expect(await saveChapter(editor, bookId, null, { number: 2, nameMl: "രണ്ടാം അധ്യായം", published: true })).toMatchObject({ ok: true });
    const dup = await saveChapter(editor, bookId, null, { number: 1, nameMl: "again" });
    expect(dup).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { number: expect.stringContaining("already exists") } });
  });

  it("adds, edits, reorders and deletes sub-headings", async () => {
    const ch = (await db.bookChapter.findFirstOrThrow({ where: { bookId, number: 1 } })).id;
    const a = await saveSubheading(editor, bookId, ch, null, { headingMl: "എ", body: "വാചകം എ" });
    const b = await saveSubheading(editor, bookId, ch, null, { headingMl: "ബി", body: "വാചകം ബി" });
    const c = await saveSubheading(editor, bookId, ch, null, { headingMl: "സി", body: "" });
    const [ida, idb, idc] = [a, b, c].map((x) => (x as { id: string }).id);
    const order = async () => (await getChapterForEdit(bookId, ch)).ok ? ((await getChapterForEdit(bookId, ch)) as { subheadings: { headingMl: string }[] }).subheadings.map((s) => s.headingMl) : [];
    expect(await order()).toEqual(["എ", "ബി", "സി"]);
    await moveSubheading(editor, bookId, ch, idc, "up");
    expect(await order()).toEqual(["എ", "സി", "ബി"]);
    await moveSubheading(editor, bookId, ch, ida, "up"); // already first: no change
    expect(await order()).toEqual(["എ", "സി", "ബി"]);
    expect(await saveSubheading(editor, bookId, ch, idb, { headingMl: "ബി 2", body: "പുതിയത്" })).toMatchObject({ ok: true });
    expect(await deleteSubheading(editor, bookId, ch, ida)).toMatchObject({ ok: true });
    expect(await order()).toEqual(["സി", "ബി 2"]);
    expect(await saveSubheading(editor, bookId, ch, null, { headingMl: "" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await db.auditLog.count({ where: { entityId: idc, action: "book.subheading.move" } })).toBe(1);
  });

  it("footnotes: unique number per chapter, missing ones reported", async () => {
    const ch = (await db.bookChapter.findFirstOrThrow({ where: { bookId, number: 1 } })).id;
    let e = await getChapterForEdit(bookId, ch);
    expect(e.ok && e.check.missing).toEqual([5]);
    const f = await saveFootnote(editor, bookId, { kind: "chapter", id: ch }, null, { number: 5, text: "അഞ്ച്" });
    expect(f.ok).toBe(true);
    expect(await saveFootnote(editor, bookId, { kind: "chapter", id: ch }, null, { number: 5, text: "dup" })).toMatchObject({ ok: false, code: "VALIDATION" });
    e = await getChapterForEdit(bookId, ch);
    expect(e.ok && e.check).toEqual({ missing: [], unused: [] });
    const other = await saveFootnote(editor, bookId, { kind: "chapter", id: ch }, null, { number: 9, text: "ഒമ്പത്" });
    expect(await deleteFootnote(editor, bookId, { kind: "chapter", id: ch }, (other as { id: string }).id)).toMatchObject({ ok: true });
  });

  it("public reads follow the structure and hide unpublished chapters", async () => {
    const tree = await getBookTree(bookId);
    expect(tree.ok && tree.chapters.map((c) => c.number)).toEqual([1, 2]);
    expect(tree.ok && tree.intro?.parts).toBe(1);
    expect((await listBooks()).some((b) => b.slug === RUN)).toBe(true);
    const ch1 = await getBookChapter(RUN, 1);
    expect(ch1?.subheadings.map((s) => s.heading.ml)).toEqual(["സി", "ബി 2"]);
    expect(ch1?.footnotes).toEqual([{ number: 5, text: "അഞ്ച്" }]);
    expect(ch1?.next?.number).toBe(2);
    expect((await getBookIntro(RUN))?.footnotes.length).toBe(1);
    const ch2 = (await db.bookChapter.findFirstOrThrow({ where: { bookId, number: 2 } })).id;
    await saveChapter(editor, bookId, ch2, { number: 2, nameMl: "രണ്ടാം അധ്യായം", published: false });
    // getBook is cached per request in Next; in tests each call is fresh.
    expect((await getBook(RUN))?.chapters.map((c) => c.number)).toEqual([1]);
    expect(await getBookChapter(RUN, 2)).toBeNull();
  });

  it("deleting a chapter removes its sub-headings and footnotes", async () => {
    const ch = (await db.bookChapter.findFirstOrThrow({ where: { bookId, number: 1 } })).id;
    expect(await deleteChapter(translator, bookId, ch)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await deleteChapter(editor, bookId, ch)).toMatchObject({ ok: true });
    expect(await db.bookSubheading.count({ where: { chapterId: ch } })).toBe(0);
    expect(await db.bookFootnote.count({ where: { chapterId: ch } })).toBe(0);
  });

  it("shows picked pictures under a sub-heading, in order, and protects them from deletion", async () => {
    const mk = (kind: "IMAGE" | "AUDIO", n: string) => db.media.create({ data: { kind, url: `/media/${n}`, captionMl: `${RUN} ചിത്രം ${n}`, captionEn: `${RUN} ${n}`, credit: "Museum", licence: "CC0" } });
    const [a, b, audio] = await Promise.all([mk("IMAGE", "a"), mk("IMAGE", "b"), mk("AUDIO", "c")]);
    try {
      const ch = ((await saveChapter(editor, bookId, null, { number: 77, nameMl: "ചിത്ര അധ്യായം", published: true })) as { id: string }).id;
      const sh = ((await saveSubheading(editor, bookId, ch, null, { headingMl: "തലക്കെട്ട്", body: "വാചകം" })) as { id: string }).id;
      const page = async () => (await getBookChapter(RUN, 77))!.subheadings[0];
      expect((await page()).pictures).toEqual([]);

      expect(await saveSubheadingPictures(translator, bookId, ch, sh, [a.id])).toMatchObject({ ok: false, code: "FORBIDDEN" });
      expect(await saveSubheadingPictures(editor, bookId, ch, sh, [audio.id])).toMatchObject({ ok: false, code: "VALIDATION" });
      expect(await saveSubheadingPictures(editor, bookId, ch, sh, ["missing"])).toMatchObject({ ok: false, code: "VALIDATION" });
      expect(await saveSubheadingPictures(editor, bookId, ch, "missing", [a.id])).toMatchObject({ ok: false, code: "NOT_FOUND" });
      expect(await saveSubheadingPictures(editor, bookId, ch, sh, [b.id, a.id, b.id])).toMatchObject({ ok: true });

      // Saving the text keeps the pictures, and adding pictures leaves the text alone.
      expect(await saveSubheading(editor, bookId, ch, sh, { headingMl: "തലക്കെട്ട്", body: "പുതിയ വാചകം" })).toMatchObject({ ok: true });
      const p = await page();
      expect(p.body).toBe("പുതിയ വാചകം");
      expect(p.pictures.map((x) => x.mediaId)).toEqual([b.id, a.id]);
      expect(p.pictures[0]).toMatchObject({ caption: { ml: `${RUN} ചിത്രം b` }, credit: "Museum" });
      const e = await getChapterForEdit(bookId, ch);
      expect(e.ok && e.subheadings[0].pictures.map((x) => x.id)).toEqual([b.id, a.id]);

      expect((await findMediaUsages(a.id)).map((u) => u.type)).toEqual(["Book chapter"]);
      expect(await deleteMedia(editor, a.id)).toMatchObject({ ok: false, code: "IN_USE" });
      expect(await saveSubheadingPictures(editor, bookId, ch, sh, [])).toMatchObject({ ok: true });
      expect((await page()).pictures).toEqual([]);
    } finally {
      await db.media.deleteMany({ where: { id: { in: [a.id, b.id, audio.id] } } });
    }
  });
});
