// Public reads for books. Only published books, and only their published introduction / chapters, are exposed.
import "server-only";
import { db } from "@/lib/db";
import { shared } from "@/lib/content/shared-cache";
import { publicPicture } from "@/lib/media-url";
import type { ImageRef, L10n } from "@/lib/content/types";
import { readingMinutes } from "./format";
import { pickYears, type Years } from "./period";

const l = (ml?: string | null, en?: string | null): L10n => ({ ml: ml ?? "", en: en || ml || "" });

export type BookCard = { slug: string; title: L10n; author?: L10n; description?: L10n; chapterCount: number; hasIntro: boolean; periodName?: L10n; years: Years };
export type ChapterLink = { number: number; name: L10n; subheadings: string[]; summary?: string; years: Years };
export type BookDetail = BookCard & { intro: { title: L10n } | null; chapters: ChapterLink[] };
export type Footnote = { number: number; text: string };
export type BookIntroPage = { book: { slug: string; title: L10n; author?: L10n }; title: L10n; body: string; signature?: string; footnotes: Footnote[]; firstChapter?: ChapterLink; minutes: number };
export type BookChapterPage = {
  book: { slug: string; title: L10n; author?: L10n; hasIntro: boolean };
  number: number; name: L10n; summary?: string; description: string; years: Years;
  subheadings: { id: string; heading: L10n; body: string; years: Years; pictures: ImageRef[] }[];
  footnotes: Footnote[]; prev?: ChapterLink; next?: ChapterLink; minutes: number;
};

const PUB = { published: true } as const;
const YEARS = { startHijri: true, endHijri: true, startGreg: true, endGreg: true } as const;
type PeriodRow = Years & { periodNameMl: string | null; periodNameEn: string | null };
const period = (b: PeriodRow) => ({ periodName: b.periodNameMl || b.periodNameEn ? l(b.periodNameMl, b.periodNameEn) : undefined, years: pickYears(b) });

async function listBooksUncached(): Promise<BookCard[]> {
  const rows = await db.book.findMany({
    where: PUB, orderBy: [{ sortOrder: "asc" }, { titleMl: "asc" }],
    select: { slug: true, titleMl: true, titleEn: true, authorMl: true, authorEn: true, descriptionMl: true, descriptionEn: true, periodNameMl: true, periodNameEn: true, ...YEARS, intro: { select: { published: true } }, _count: { select: { chapters: { where: PUB } } } },
  });
  return rows.map((b) => ({
    slug: b.slug, title: l(b.titleMl, b.titleEn), author: b.authorMl || b.authorEn ? l(b.authorMl, b.authorEn) : undefined,
    description: b.descriptionMl || b.descriptionEn ? l(b.descriptionMl, b.descriptionEn) : undefined,
    chapterCount: b._count.chapters, hasIntro: !!b.intro?.published, ...period(b),
  }));
}

async function getBookUncached(slug: string): Promise<BookDetail | null> {
  const b = await db.book.findFirst({
    where: { slug, ...PUB },
    include: {
      intro: { select: { titleMl: true, titleEn: true, published: true } },
      chapters: { where: PUB, orderBy: { number: "asc" }, select: { number: true, nameMl: true, nameEn: true, summary: true, ...YEARS, subheadings: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { headingMl: true } } } },
    },
  });
  if (!b) return null;
  return {
    slug: b.slug, title: l(b.titleMl, b.titleEn), author: b.authorMl || b.authorEn ? l(b.authorMl, b.authorEn) : undefined,
    description: b.descriptionMl || b.descriptionEn ? l(b.descriptionMl, b.descriptionEn) : undefined,
    chapterCount: b.chapters.length, hasIntro: !!b.intro?.published, ...period(b),
    intro: b.intro?.published ? { title: l(b.intro.titleMl, b.intro.titleEn) } : null,
    chapters: b.chapters.map((c) => ({ number: c.number, name: l(c.nameMl, c.nameEn), subheadings: c.subheadings.map((s) => s.headingMl), summary: c.summary ?? undefined, years: pickYears(c) })),
  };
}

async function getBookIntroUncached(slug: string): Promise<BookIntroPage | null> {
  const book = await getBook(slug);
  if (!book?.intro) return null;
  const i = await db.bookIntro.findFirst({ where: { book: { slug }, published: true }, include: { footnotes: { orderBy: { number: "asc" } } } });
  if (!i) return null;
  return {
    book: { slug: book.slug, title: book.title, author: book.author }, title: l(i.titleMl, i.titleEn), body: i.body, signature: i.signature ?? undefined,
    footnotes: i.footnotes.map((f) => ({ number: f.number, text: f.text })), firstChapter: book.chapters[0], minutes: readingMinutes(i.body),
  };
}

async function getBookChapterUncached(slug: string, number: number): Promise<BookChapterPage | null> {
  const book = await getBook(slug);
  if (!book) return null;
  const at = book.chapters.findIndex((c) => c.number === number);
  if (at < 0) return null;
  const c = await db.bookChapter.findFirst({
    where: { book: { slug }, number, ...PUB },
    include: { subheadings: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }, footnotes: { orderBy: { number: "asc" } } },
  });
  if (!c) return null;
  const ids = c.subheadings.flatMap((s) => s.imageIds);
  const media = new Map(ids.length ? (await db.media.findMany({ where: { id: { in: ids }, kind: "IMAGE" } })).map((m) => [m.id, publicPicture(m)]) : []);
  return {
    book: { slug: book.slug, title: book.title, author: book.author, hasIntro: book.hasIntro },
    number: c.number, name: l(c.nameMl, c.nameEn), summary: c.summary ?? undefined, description: c.description, years: pickYears(c),
    subheadings: c.subheadings.map((s) => ({ id: s.id, heading: l(s.headingMl, s.headingEn), body: s.body, years: pickYears(s), pictures: s.imageIds.flatMap((i) => media.get(i) ?? []) })),
    footnotes: c.footnotes.map((f) => ({ number: f.number, text: f.text })),
    prev: book.chapters[at - 1], next: book.chapters[at + 1],
    minutes: readingMinutes(c.description, ...c.subheadings.map((s) => s.body)),
  };
}

// Kept between requests (shared-cache.ts); one read per request even when metadata and the page both ask.
export const listBooks = shared("listBooks", listBooksUncached);
export const getBook = shared("getBook", getBookUncached);
export const getBookIntro = shared("getBookIntro", getBookIntroUncached);
export const getBookChapter = shared("getBookChapter", getBookChapterUncached, 2);
