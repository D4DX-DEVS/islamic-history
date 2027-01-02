// Public side of book cross-links: a book / chapter's linked records, and the reverse "which chapters cite this record".
// Only records that are visible on the website are returned, so every link opens an existing detail page.
import "server-only";
import { db } from "@/lib/db";
import { shared } from "@/lib/content/shared-cache";
import { getFlags } from "@/lib/flags";
import type { L10n } from "@/lib/content/types";
import { LINK_FIELD, LINK_KINDS, pickLinks, type LinkField, type LinkIds, type LinkKind } from "./links-def";

const l = (ml?: string | null, en?: string | null): L10n => ({ ml: ml || en || "", en: en || ml || "" });

export type RelatedItem = { href: string; label: L10n };
export type RelatedGroups = Record<LinkKind, RelatedItem[]>;

/** Keeps the admin's order: rows come back from the DB in any order. */
const ordered = <T extends { id: string }>(ids: string[], rows: T[]) => {
  const by = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => by.get(id)).filter((r): r is T => !!r);
};

/** Resolves stored ids to links, dropping anything deleted, unpublished or switched off. */
export async function resolveLinks(links: LinkIds): Promise<RelatedGroups> {
  const has = (f: LinkField) => links[f].length > 0;
  const inIds = (f: LinkField) => ({ id: { in: links[f] } });
  const [eras, articles, places, events, timeline, maps, people, dynasties, flags] = await Promise.all([
    has("eraIds") ? db.era.findMany({ where: { ...inIds("eraIds"), published: true }, select: { id: true, slug: true, nameMl: true, nameEn: true } }) : [],
    has("articleIds") ? db.article.findMany({ where: { ...inIds("articleIds"), status: "PUBLISHED" }, select: { id: true, slug: true, translations: { select: { lang: true, title: true } } } }) : [],
    has("placeIds") ? db.place.findMany({ where: { ...inIds("placeIds"), published: true }, select: { id: true, slug: true, nameMl: true, nameEn: true } }) : [],
    has("eventIds") ? db.event.findMany({ where: { ...inIds("eventIds"), published: true }, select: { id: true, slug: true, nameMl: true, nameEn: true } }) : [],
    has("timelineIds")
      ? db.timelineItem.findMany({
          // Same visibility rule as the timeline page: standalone entries, or entries whose event is published.
          where: { ...inIds("timelineIds"), OR: [{ event: null }, { event: { published: true } }] },
          select: { id: true, titleMl: true, titleEn: true, yearHijri: true, era: { select: { slug: true } }, event: { select: { slug: true, nameMl: true, nameEn: true } } },
        })
      : [],
    has("mapIds") ? db.historicalMap.findMany({ where: inIds("mapIds"), select: { id: true, slug: true, nameMl: true, nameEn: true } }) : [],
    has("personIds") ? db.person.findMany({ where: { ...inIds("personIds"), published: true }, select: { id: true, slug: true, nameMl: true, nameEn: true } }) : [],
    has("dynastyIds") ? db.dynasty.findMany({ where: inIds("dynastyIds"), select: { id: true, slug: true, nameMl: true, nameEn: true } }) : [],
    getFlags(),
  ]);
  const title = (a: (typeof articles)[number], lang: "ml" | "en") => a.translations.find((t) => t.lang === lang)?.title;
  return {
    era: ordered(links.eraIds, eras).map((e) => ({ href: `/eras/${e.slug}`, label: l(e.nameMl, e.nameEn) })),
    article: ordered(links.articleIds, articles).map((a) => ({ href: `/articles/${a.slug}`, label: l(title(a, "ml"), title(a, "en")) })),
    place: ordered(links.placeIds, places).map((p) => ({ href: `/places/${p.slug}`, label: l(p.nameMl, p.nameEn) })),
    event: ordered(links.eventIds, events).map((e) => ({ href: `/events/${e.slug}`, label: l(e.nameMl, e.nameEn) })),
    timeline: ordered(links.timelineIds, timeline).map((t) => {
      const label = l(t.titleMl ?? t.event?.nameMl, t.titleEn ?? t.event?.nameEn);
      const year = t.yearHijri != null ? ` (${t.yearHijri})` : "";
      return { href: t.event ? `/events/${t.event.slug}` : `/timeline?era=${t.era.slug}`, label: { ml: label.ml + year, en: label.en + year } };
    }),
    map: flags.featureMaps ? ordered(links.mapIds, maps).map((m) => ({ href: `/maps/${m.slug}`, label: l(m.nameMl, m.nameEn) })) : [],
    person: ordered(links.personIds, people).map((p) => ({ href: `/people/${p.slug}`, label: l(p.nameMl, p.nameEn) })),
    dynasty: ordered(links.dynastyIds, dynasties).map((d) => ({ href: `/dynasties/${d.slug}`, label: l(d.nameMl, d.nameEn) })),
  };
}

export const hasRelated = (g: RelatedGroups) => LINK_KINDS.some((k) => g[k].length > 0);

const linkSelect = Object.fromEntries(LINK_KINDS.map((k) => [LINK_FIELD[k], true])) as Record<LinkField, true>;

async function bookLinksUncached(slug: string): Promise<RelatedGroups | null> {
  const b = await db.book.findFirst({ where: { slug, published: true }, select: linkSelect });
  return b ? resolveLinks(pickLinks(b)) : null;
}
async function chapterLinksUncached(slug: string, number: number): Promise<RelatedGroups | null> {
  const c = await db.bookChapter.findFirst({ where: { number, published: true, book: { slug, published: true } }, select: linkSelect });
  return c ? resolveLinks(pickLinks(c)) : null;
}

// ── Reverse: which published books / chapters link to a record ────────────────
export type BookCitation = { href: string; book: L10n; chapter?: { number: number; name: L10n } };

const KIND_MODEL = { era: "era", article: "article", place: "place", event: "event", map: "historicalMap", person: "person", dynasty: "dynasty" } as const;
type CitableKind = keyof typeof KIND_MODEL;

async function citationsUncached(kind: CitableKind, slug: string): Promise<BookCitation[]> {
  const where = { slug };
  const row =
    kind === "era" ? await db.era.findUnique({ where, select: { id: true } })
    : kind === "article" ? await db.article.findUnique({ where, select: { id: true } })
    : kind === "place" ? await db.place.findUnique({ where, select: { id: true } })
    : kind === "event" ? await db.event.findUnique({ where, select: { id: true } })
    : kind === "person" ? await db.person.findUnique({ where, select: { id: true } })
    : kind === "dynasty" ? await db.dynasty.findUnique({ where, select: { id: true } })
    : await db.historicalMap.findUnique({ where, select: { id: true } });
  if (!row) return [];
  const field = LINK_FIELD[kind];
  const has = { [field]: { has: row.id } };
  const [books, chapters] = await Promise.all([
    db.book.findMany({ where: { ...has, published: true }, orderBy: [{ sortOrder: "asc" }, { titleMl: "asc" }], select: { slug: true, titleMl: true, titleEn: true } }),
    db.bookChapter.findMany({
      where: { ...has, published: true, book: { published: true } },
      orderBy: [{ bookId: "asc" }, { number: "asc" }],
      select: { number: true, nameMl: true, nameEn: true, book: { select: { slug: true, titleMl: true, titleEn: true } } },
    }),
  ]);
  return [
    ...books.map((b) => ({ href: `/books/${b.slug}`, book: l(b.titleMl, b.titleEn) })),
    ...chapters.map((c) => ({ href: `/books/${c.book.slug}/chapters/${c.number}`, book: l(c.book.titleMl, c.book.titleEn), chapter: { number: c.number, name: l(c.nameMl, c.nameEn) } })),
  ];
}

export const getBookLinks = shared("getBookLinks", bookLinksUncached);
export const getChapterLinks = shared("getChapterLinks", chapterLinksUncached, 2);
export const getBookCitations = shared("getBookCitations", citationsUncached, 2);
