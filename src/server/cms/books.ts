// Book structure editors (introduction, chapters, sub-headings, footnotes). Same rules as the generic CMS engine:
// capability check, Zod validation from the field definitions, and an audit entry for every write.
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { footnoteRefs } from "@/lib/books/format";
import { cmsFail, writeAudit, type CmsActor } from "./guard";
import { parseInput } from "./crud/schema";
import type { CrudResult } from "./crud/service";
import { checkYears, chapterFields, footnoteFields, introFields, linkFields, subheadingFields } from "./books-fields";
import { LINK_FIELD, LINK_KINDS, LINK_MODEL, pickLinks, type LinkIds } from "@/lib/books/links-def";
import { delegate } from "./crud/delegate";
import type { Opt } from "./crud/types";
import { pickYears, type Years } from "@/lib/books/period";
import { articleFromSubheading, sameBody } from "@/lib/books/article-body";
import { Prisma } from "@prisma/client";

const forbidden = () => cmsFail("FORBIDDEN", "You do not have permission to do that.");
const invalid = (fieldErrors: Record<string, string>) => ({ ...cmsFail("VALIDATION", "Please fix the highlighted fields."), fieldErrors });
const notFound = (what: string) => cmsFail("NOT_FOUND", `${what} not found.`);
const canEdit = (a: CmsActor) => can(a.role, "entity.edit");

/** Year columns as form values (empty string = not set). */
const yearValues = (r: Years) => Object.fromEntries(Object.entries(pickYears(r)).map(([k, v]) => [k, v == null ? "" : String(v)]));

export type FootnoteRow = { id: string; number: number; text: string };
export type ChapterSummary = { id: string; number: number; nameMl: string; nameEn: string | null; published: boolean; subheadings: number; footnotes: number };
export type BookTree = {
  book: { id: string; slug: string; titleMl: string; published: boolean };
  intro: { id: string; titleMl: string; published: boolean; footnotes: number; parts: number } | null;
  chapters: ChapterSummary[];
};

export async function getBookTree(bookId: string): Promise<CrudResult<BookTree>> {
  const b = await db.book.findUnique({
    where: { id: bookId },
    select: {
      id: true, slug: true, titleMl: true, published: true,
      intro: { select: { id: true, titleMl: true, published: true, body: true, _count: { select: { footnotes: true } } } },
      chapters: { orderBy: { number: "asc" }, select: { id: true, number: true, nameMl: true, nameEn: true, published: true, _count: { select: { subheadings: true, footnotes: true } } } },
    },
  });
  if (!b) return notFound("Book");
  return {
    ok: true,
    book: { id: b.id, slug: b.slug, titleMl: b.titleMl, published: b.published },
    intro: b.intro ? { id: b.intro.id, titleMl: b.intro.titleMl, published: b.intro.published, footnotes: b.intro._count.footnotes, parts: (b.intro.body.match(/^---/gm) ?? []).length } : null,
    chapters: b.chapters.map((c) => ({ id: c.id, number: c.number, nameMl: c.nameMl, nameEn: c.nameEn, published: c.published, subheadings: c._count.subheadings, footnotes: c._count.footnotes })),
  };
}

/** Footnote numbers referenced in the text but missing, and footnotes never referenced. Shown as warnings in the editor. */
export function footnoteCheck(texts: string[], notes: { number: number }[]) {
  const refs = footnoteRefs(...texts);
  const have = new Set(notes.map((n) => n.number));
  return { missing: refs.filter((n) => !have.has(n)), unused: notes.map((n) => n.number).filter((n) => !refs.includes(n)) };
}

// ── Introduction ──────────────────────────────────────────────────────────────
export type IntroEdit = { book: { id: string; titleMl: string; slug: string }; intro: { id: string; values: Record<string, unknown> } | null; footnotes: FootnoteRow[]; check: ReturnType<typeof footnoteCheck> };

export async function getIntroForEdit(bookId: string): Promise<CrudResult<IntroEdit>> {
  const b = await db.book.findUnique({ where: { id: bookId }, select: { id: true, titleMl: true, slug: true, intro: { include: { footnotes: { orderBy: { number: "asc" } } } } } });
  if (!b) return notFound("Book");
  const i = b.intro;
  const footnotes = i?.footnotes.map((f) => ({ id: f.id, number: f.number, text: f.text })) ?? [];
  return {
    ok: true, book: { id: b.id, titleMl: b.titleMl, slug: b.slug }, footnotes,
    intro: i ? { id: i.id, values: { titleMl: i.titleMl, titleEn: i.titleEn ?? "", body: i.body, signature: i.signature ?? "", published: i.published } } : null,
    check: footnoteCheck([i?.body ?? ""], footnotes),
  };
}

export async function saveIntro(actor: CmsActor, bookId: string, input: unknown): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await db.book.findUnique({ where: { id: bookId }, select: { id: true } }))) return notFound("Book");
  const p = parseInput(introFields, input);
  if (!p.ok) return invalid(p.fieldErrors);
  const d = p.data as { titleMl: string; titleEn: string | null; body: string | null; signature: string | null; published: boolean };
  const data = { titleMl: d.titleMl, titleEn: d.titleEn, body: d.body ?? "", signature: d.signature, published: d.published };
  const existing = await db.bookIntro.findUnique({ where: { bookId }, select: { id: true } });
  const id = existing ? (await db.bookIntro.update({ where: { bookId }, data, select: { id: true } })).id : (await db.bookIntro.create({ data: { ...data, bookId }, select: { id: true } })).id;
  await writeAudit(actor, existing ? "book.intro.update" : "book.intro.create", "BookIntro", id, { bookId, chars: data.body.length });
  return { ok: true, id };
}

export async function deleteIntro(actor: CmsActor, bookId: string): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  const i = await db.bookIntro.findUnique({ where: { bookId }, select: { id: true } });
  if (!i) return notFound("Introduction");
  await db.bookIntro.delete({ where: { id: i.id } });
  await writeAudit(actor, "book.intro.delete", "BookIntro", i.id, { bookId });
  return { ok: true, id: i.id };
}

// ── Chapters ──────────────────────────────────────────────────────────────────
export type PictureRow = { id: string; url: string; label: string };
export type SubheadingRow = { pictures: PictureRow[]; id: string; sortOrder: number; headingMl: string; headingEn: string | null; body: string; years: Record<string, string>; article: { id: string; slug: string } | null };
export type ChapterEdit = {
  book: { id: string; titleMl: string; slug: string };
  chapter: { id: string; number: number; values: Record<string, unknown> } | null;
  subheadings: SubheadingRow[]; footnotes: FootnoteRow[]; check: ReturnType<typeof footnoteCheck>; nextNumber: number;
};

export async function getChapterForEdit(bookId: string, chapterId: string | null): Promise<CrudResult<ChapterEdit>> {
  const b = await db.book.findUnique({ where: { id: bookId }, select: { id: true, titleMl: true, slug: true, chapters: { select: { number: true } } } });
  if (!b) return notFound("Book");
  const nextNumber = Math.max(0, ...b.chapters.map((c) => c.number)) + 1;
  if (!chapterId) return { ok: true, book: { id: b.id, titleMl: b.titleMl, slug: b.slug }, chapter: null, subheadings: [], footnotes: [], check: { missing: [], unused: [] }, nextNumber };
  const c = await db.bookChapter.findFirst({
    where: { id: chapterId, bookId },
    include: { subheadings: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }, footnotes: { orderBy: { number: "asc" } } },
  });
  if (!c) return notFound("Chapter");
  const linked = await db.article.findMany({ where: { id: { in: c.subheadings.flatMap((s) => s.articleId ?? []) } }, select: { id: true, slug: true } });
  const pictures = await picturesOf(c.subheadings.flatMap((s) => s.imageIds));
  const subheadings = c.subheadings.map((s) => ({ pictures: s.imageIds.flatMap((i) => pictures.get(i) ?? []), id: s.id, sortOrder: s.sortOrder, headingMl: s.headingMl, headingEn: s.headingEn, body: s.body, years: yearValues(s), article: linked.find((a) => a.id === s.articleId) ?? null }));
  const footnotes = c.footnotes.map((f) => ({ id: f.id, number: f.number, text: f.text }));
  return {
    ok: true, book: { id: b.id, titleMl: b.titleMl, slug: b.slug }, nextNumber, subheadings, footnotes,
    chapter: { id: c.id, number: c.number, values: { number: c.number, nameMl: c.nameMl, nameEn: c.nameEn ?? "", ...yearValues(c), summary: c.summary ?? "", description: c.description, published: c.published } },
    check: footnoteCheck([c.description, ...subheadings.map((s) => s.body)], footnotes),
  };
}

export async function saveChapter(actor: CmsActor, bookId: string, chapterId: string | null, input: unknown): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await db.book.findUnique({ where: { id: bookId }, select: { id: true } }))) return notFound("Book");
  const p = parseInput(chapterFields, input);
  if (!p.ok) return invalid(p.fieldErrors);
  const d = p.data as { number: number; nameMl: string; nameEn: string | null; summary: string | null; description: string | null; published: boolean } & Years;
  const years = checkYears(p.data);
  if (Object.keys(years).length) return invalid(years);
  const clash = await db.bookChapter.findFirst({ where: { bookId, number: d.number, ...(chapterId ? { id: { not: chapterId } } : {}) }, select: { id: true } });
  if (clash) return invalid({ number: `Chapter ${d.number} already exists in this book` });
  const data = { number: d.number, nameMl: d.nameMl, nameEn: d.nameEn, summary: d.summary, description: d.description ?? "", published: d.published, ...pickYears(d) };
  let id = chapterId;
  if (id) {
    if (!(await db.bookChapter.findFirst({ where: { id, bookId }, select: { id: true } }))) return notFound("Chapter");
    await db.bookChapter.update({ where: { id }, data });
  } else id = (await db.bookChapter.create({ data: { ...data, bookId }, select: { id: true } })).id;
  await writeAudit(actor, chapterId ? "book.chapter.update" : "book.chapter.create", "BookChapter", id, { bookId, number: d.number, name: d.nameMl });
  return { ok: true, id };
}

export async function deleteChapter(actor: CmsActor, bookId: string, chapterId: string): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  const c = await db.bookChapter.findFirst({ where: { id: chapterId, bookId }, select: { id: true, number: true } });
  if (!c) return notFound("Chapter");
  await db.bookChapter.delete({ where: { id: c.id } }); // sub-headings and footnotes cascade
  await writeAudit(actor, "book.chapter.delete", "BookChapter", c.id, { bookId, number: c.number });
  return { ok: true, id: c.id };
}

/** Carries an edited sub-heading over to the article made from it, unless that article was changed on its own since. */
async function syncArticle(articleId: string, chapterId: string, old: { headingMl: string; body: string }, now: { headingMl: string; body: string }) {
  const [t, notes] = await Promise.all([
    db.articleTranslation.findUnique({ where: { articleId_lang: { articleId, lang: "ml" } }, select: { id: true, title: true, body: true } }),
    db.bookFootnote.findMany({ where: { chapterId }, select: { number: true, text: true } }),
  ]);
  if (!t || t.title !== old.headingMl || !sameBody(t.body, articleFromSubheading(old.body, notes))) return;
  await db.articleTranslation.update({ where: { id: t.id }, data: { title: now.headingMl, body: articleFromSubheading(now.body, notes) as unknown as Prisma.InputJsonValue } });
}

/** The picked images in the order of `ids`; a picture that no longer exists is left out. */
async function picturesOf(ids: string[]): Promise<Map<string, PictureRow>> {
  if (!ids.length) return new Map();
  const rows = await db.media.findMany({ where: { id: { in: ids }, kind: "IMAGE" }, select: { id: true, url: true, captionMl: true, captionEn: true } });
  return new Map(rows.map((m) => [m.id, { id: m.id, url: m.url, label: m.captionEn || m.captionMl || "Picture" }]));
}

// ── Sub-headings ──────────────────────────────────────────────────────────────
async function chapterOf(bookId: string, chapterId: string) {
  return db.bookChapter.findFirst({ where: { id: chapterId, bookId }, select: { id: true } });
}

export async function saveSubheading(actor: CmsActor, bookId: string, chapterId: string, id: string | null, input: unknown): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await chapterOf(bookId, chapterId))) return notFound("Chapter");
  const p = parseInput(subheadingFields, input);
  if (!p.ok) return invalid(p.fieldErrors);
  const d = p.data as { headingMl: string; headingEn: string | null; body: string | null } & Years;
  const years = checkYears(p.data);
  if (Object.keys(years).length) return invalid(years);
  const data = { headingMl: d.headingMl, headingEn: d.headingEn, body: d.body ?? "", ...pickYears(d) };
  let sid = id;
  if (sid) {
    const old = await db.bookSubheading.findFirst({ where: { id: sid, chapterId }, select: { articleId: true, headingMl: true, body: true } });
    if (!old) return notFound("Sub-heading");
    await db.bookSubheading.update({ where: { id: sid }, data });
    if (old.articleId && (old.body !== data.body || old.headingMl !== data.headingMl)) await syncArticle(old.articleId, chapterId, old, data);
  } else {
    const last = await db.bookSubheading.findFirst({ where: { chapterId }, orderBy: { sortOrder: "desc" }, select: { sortOrder: true } });
    sid = (await db.bookSubheading.create({ data: { ...data, chapterId, sortOrder: (last?.sortOrder ?? -1) + 1 }, select: { id: true } })).id;
  }
  await writeAudit(actor, id ? "book.subheading.update" : "book.subheading.create", "BookSubheading", sid, { chapterId, heading: d.headingMl });
  return { ok: true, id: sid };
}

export const MAX_PICTURES = 10;
/** Sets the pictures shown under a sub-heading, in order. Only images from the media library; the text is not touched. */
export async function saveSubheadingPictures(actor: CmsActor, bookId: string, chapterId: string, id: string, imageIds: string[]): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await chapterOf(bookId, chapterId))) return notFound("Chapter");
  const ids = [...new Set(imageIds)];
  if (ids.length > MAX_PICTURES) return cmsFail("VALIDATION", `A sub-heading can have up to ${MAX_PICTURES} pictures.`);
  if ((await picturesOf(ids)).size !== ids.length) return cmsFail("VALIDATION", "Choose pictures from the media library. One of them no longer exists or is not an image.");
  const r = await db.bookSubheading.updateMany({ where: { id, chapterId }, data: { imageIds: ids } });
  if (!r.count) return notFound("Sub-heading");
  await writeAudit(actor, "book.subheading.pictures", "BookSubheading", id, { chapterId, imageIds: ids });
  return { ok: true, id };
}

/** Moves a sub-heading one place up or down. Order numbers are rewritten 0..n-1 so gaps or ties never confuse it. */
export async function moveSubheading(actor: CmsActor, bookId: string, chapterId: string, id: string, dir: "up" | "down"): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await chapterOf(bookId, chapterId))) return notFound("Chapter");
  const rows = await db.bookSubheading.findMany({ where: { chapterId }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, sortOrder: true } });
  const i = rows.findIndex((r) => r.id === id);
  if (i < 0) return notFound("Sub-heading");
  const j = dir === "up" ? i - 1 : i + 1;
  if (j < 0 || j >= rows.length) return { ok: true, id };
  [rows[i], rows[j]] = [rows[j], rows[i]];
  await Promise.all(rows.map((r, k) => (r.sortOrder === k ? null : db.bookSubheading.update({ where: { id: r.id }, data: { sortOrder: k } }))));
  await writeAudit(actor, "book.subheading.move", "BookSubheading", id, { chapterId, dir, position: j + 1 });
  return { ok: true, id };
}

export async function deleteSubheading(actor: CmsActor, bookId: string, chapterId: string, id: string): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await chapterOf(bookId, chapterId))) return notFound("Chapter");
  const r = await db.bookSubheading.deleteMany({ where: { id, chapterId } });
  if (!r.count) return notFound("Sub-heading");
  await writeAudit(actor, "book.subheading.delete", "BookSubheading", id, { chapterId });
  return { ok: true, id };
}

// ── Footnotes (of a chapter or of the introduction) ──────────────────────────
export type FootnoteOwner = { kind: "chapter"; id: string } | { kind: "intro"; id: string };

async function ownerExists(bookId: string, o: FootnoteOwner) {
  return o.kind === "chapter" ? !!(await chapterOf(bookId, o.id)) : !!(await db.bookIntro.findFirst({ where: { id: o.id, bookId }, select: { id: true } }));
}
const ownerWhere = (o: FootnoteOwner) => (o.kind === "chapter" ? { chapterId: o.id } : { introId: o.id });

export async function saveFootnote(actor: CmsActor, bookId: string, owner: FootnoteOwner, id: string | null, input: unknown): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await ownerExists(bookId, owner))) return notFound(owner.kind === "chapter" ? "Chapter" : "Introduction");
  const p = parseInput(footnoteFields, input);
  if (!p.ok) return invalid(p.fieldErrors);
  const d = p.data as { number: number; text: string };
  const clash = await db.bookFootnote.findFirst({ where: { ...ownerWhere(owner), number: d.number, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
  if (clash) return invalid({ number: `Footnote ${d.number} already exists here` });
  let fid = id;
  if (fid) {
    if (!(await db.bookFootnote.findFirst({ where: { id: fid, ...ownerWhere(owner) }, select: { id: true } }))) return notFound("Footnote");
    await db.bookFootnote.update({ where: { id: fid }, data: { number: d.number, text: d.text } });
  } else fid = (await db.bookFootnote.create({ data: { ...ownerWhere(owner), number: d.number, text: d.text }, select: { id: true } })).id;
  await writeAudit(actor, id ? "book.footnote.update" : "book.footnote.create", "BookFootnote", fid, { [owner.kind === "chapter" ? "chapterId" : "introId"]: owner.id, number: d.number });
  return { ok: true, id: fid };
}

export async function deleteFootnote(actor: CmsActor, bookId: string, owner: FootnoteOwner, id: string): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await ownerExists(bookId, owner))) return notFound(owner.kind === "chapter" ? "Chapter" : "Introduction");
  const r = await db.bookFootnote.deleteMany({ where: { id, ...ownerWhere(owner) } });
  if (!r.count) return notFound("Footnote");
  await writeAudit(actor, "book.footnote.delete", "BookFootnote", id, { [owner.kind === "chapter" ? "chapterId" : "introId"]: owner.id });
  return { ok: true, id };
}

// ── Cross-links (book or chapter → existing eras, articles, places, events, timeline entries, maps, people, dynasties) ──────────
export type LinksOwner = { bookId: string; chapterId: string | null };
export type LinksEdit = { values: LinkIds; options: Record<string, Opt[]> };

const both = (en?: string | null, ml?: string | null) => [en, ml].filter(Boolean).join(" · ") || "(untitled)";

/** Every record that can be linked, labelled for the admin picker (English · Malayalam, plus status / year hints). */
export async function linkOptions(): Promise<Record<string, Opt[]>> {
  const [eras, articles, places, events, timeline, maps, people, dynasties] = await Promise.all([
    db.era.findMany({ orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }], select: { id: true, nameEn: true, nameMl: true, published: true } }),
    db.article.findMany({ orderBy: { slug: "asc" }, select: { id: true, slug: true, status: true, translations: { select: { lang: true, title: true } } } }),
    db.place.findMany({ orderBy: { nameEn: "asc" }, select: { id: true, nameEn: true, nameMl: true, published: true } }),
    db.event.findMany({ orderBy: [{ yearHijri: "asc" }, { nameEn: "asc" }], select: { id: true, nameEn: true, nameMl: true, yearHijri: true, published: true } }),
    db.timelineItem.findMany({ orderBy: [{ yearHijri: "asc" }, { sortOrder: "asc" }], select: { id: true, titleEn: true, titleMl: true, yearHijri: true, era: { select: { nameEn: true } }, event: { select: { nameEn: true, nameMl: true } } } }),
    db.historicalMap.findMany({ orderBy: { nameEn: "asc" }, select: { id: true, nameEn: true, nameMl: true } }),
    db.person.findMany({ orderBy: { nameEn: "asc" }, select: { id: true, nameEn: true, nameMl: true, published: true } }),
    db.dynasty.findMany({ orderBy: { startHijri: "asc" }, select: { id: true, nameEn: true, nameMl: true } }),
  ]);
  const hidden = (p: boolean) => (p ? "" : " (hidden)");
  const year = (y: number | null) => (y != null ? ` · ${y} AH` : "");
  return {
    eraIds: eras.map((e) => ({ value: e.id, label: both(e.nameEn, e.nameMl) + hidden(e.published) })),
    articleIds: articles.map((a) => {
      const t = (l: "en" | "ml") => a.translations.find((x) => x.lang === l)?.title;
      return { value: a.id, label: both(t("en"), t("ml")).replace("(untitled)", a.slug) + (a.status === "PUBLISHED" ? "" : ` (${a.status.toLowerCase().replace("_", " ")})`) };
    }),
    placeIds: places.map((p) => ({ value: p.id, label: both(p.nameEn, p.nameMl) + hidden(p.published) })),
    eventIds: events.map((e) => ({ value: e.id, label: both(e.nameEn, e.nameMl) + year(e.yearHijri) + hidden(e.published) })),
    timelineIds: timeline.map((t) => ({ value: t.id, label: both(t.titleEn ?? t.event?.nameEn, t.titleMl ?? t.event?.nameMl) + year(t.yearHijri) + ` · ${t.era.nameEn}` })),
    mapIds: maps.map((m) => ({ value: m.id, label: both(m.nameEn, m.nameMl) })),
    personIds: people.map((p) => ({ value: p.id, label: both(p.nameEn, p.nameMl) + hidden(p.published) })),
    dynastyIds: dynasties.map((d) => ({ value: d.id, label: both(d.nameEn, d.nameMl) })),
  };
}

async function linksRow(o: LinksOwner) {
  const select = Object.fromEntries(LINK_KINDS.map((k) => [LINK_FIELD[k], true]));
  return o.chapterId
    ? db.bookChapter.findFirst({ where: { id: o.chapterId, bookId: o.bookId }, select })
    : db.book.findUnique({ where: { id: o.bookId }, select });
}

/** Ids that still exist, per field, in the stored order (links to deleted records are dropped from the editor). */
async function existing(links: LinkIds): Promise<LinkIds> {
  const out = { ...links };
  await Promise.all(LINK_KINDS.map(async (k) => {
    const ids = links[LINK_FIELD[k]];
    if (!ids.length) return;
    const found = new Set((await delegate(db, LINK_MODEL[k]).findMany({ where: { id: { in: ids } }, select: { id: true } })).map((r) => r.id as string));
    out[LINK_FIELD[k]] = ids.filter((id) => found.has(id));
  }));
  return out;
}

export async function getLinksForEdit(o: LinksOwner): Promise<CrudResult<LinksEdit>> {
  const row = await linksRow(o);
  if (!row) return notFound(o.chapterId ? "Chapter" : "Book");
  const [values, options] = await Promise.all([existing(pickLinks(row as Partial<LinkIds>)), linkOptions()]);
  return { ok: true, values, options };
}

/** Replaces the link lists. Duplicates are removed (parseInput) and every id must name an existing record. */
export async function saveLinks(actor: CmsActor, o: LinksOwner, input: unknown): Promise<CrudResult<{ id: string }>> {
  if (!canEdit(actor)) return forbidden();
  if (!(await linksRow(o))) return notFound(o.chapterId ? "Chapter" : "Book");
  const p = parseInput(linkFields, input);
  if (!p.ok) return invalid(p.fieldErrors);
  const data = pickLinks(p.data as Partial<LinkIds>);
  const valid = await existing(data);
  const errors: Record<string, string> = {};
  for (const k of LINK_KINDS) {
    const f = LINK_FIELD[k];
    const gone = data[f].length - valid[f].length;
    if (gone) errors[f] = `${gone} selected item${gone > 1 ? "s" : ""} no longer exist${gone > 1 ? "" : "s"}. Reload the page and try again.`;
  }
  if (Object.keys(errors).length) return invalid(errors);
  const id = o.chapterId ?? o.bookId;
  if (o.chapterId) await db.bookChapter.update({ where: { id: o.chapterId }, data });
  else await db.book.update({ where: { id: o.bookId }, data });
  const counts = Object.fromEntries(LINK_KINDS.map((k) => [k, data[LINK_FIELD[k]].length]));
  await writeAudit(actor, o.chapterId ? "book.chapter.links" : "book.links", o.chapterId ? "BookChapter" : "Book", id, { bookId: o.bookId, ...counts });
  return { ok: true, id };
}
