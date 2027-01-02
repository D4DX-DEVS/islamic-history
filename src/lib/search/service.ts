// DB-backed search: builds the in-memory index (60 s TTL, invalidateSearchIndex()), runs text / year search, re-verifies articles are PUBLISHED.
import "server-only";
import { db } from "@/lib/db";
import { contentVersion } from "@/lib/content/content-tag";
import { shared } from "@/lib/content/shared-cache";
import type { L10n, SearchFilters, SearchResult } from "@/lib/content/types";
import { browseIndex, buildIndex, didYouMean, directMatches, makeDoc, makeFields, searchIndex, searchYear, W, type Doc, type EraRange, type SearchIndex } from "./engine";
import { parseYearQuery, type YearQuery } from "./year";

const TTL_MS = 60_000;
let cache: { ix: SearchIndex; at: number; version: number } | null = null;
let inflight: Promise<SearchIndex> | null = null;

/** Call after any CMS change to published content so search reflects it immediately (otherwise it refreshes within 60 s). */
export function invalidateSearchIndex(): void {
  cache = null;
}

const l = (ml?: string | null, en?: string | null): L10n => ({ ml: ml ?? "", en: en ?? ml ?? "" });
const yearsMeta = (h?: number | null, g?: number | null): L10n | undefined => {
  const parts = [h != null ? `${h} AH` : "", g != null ? `${g} CE` : ""].filter(Boolean).join(" / ");
  return parts ? { ml: parts, en: parts } : undefined;
};

/** The rows the index is built from: kept between requests, so a fresh server does not wait for 30 queries. */
const indexRows = shared("searchIndexRows", () =>
  Promise.all([
    db.era.findMany({ where: { published: true }, select: { id: true, slug: true, nameMl: true, nameEn: true, introMl: true, introEn: true, startHijri: true, endHijri: true, startGreg: true, endGreg: true, sortOrder: true } }),
    db.article.findMany({
      where: { status: "PUBLISHED" },
      select: {
        slug: true, isDemo: true, readingMinutes: true, sortOrder: true, era: { select: { slug: true } },
        translations: { select: { lang: true, title: true, summary: true } },
        people: { select: { person: { select: { published: true, nameMl: true, nameEn: true, alternateNames: true } } } },
        events: { select: { event: { select: { slug: true, published: true } } } },
        places: { select: { place: { select: { slug: true } } } },
        glossary: { select: { term: { select: { slug: true } } } },
        quizzes: { where: { published: true }, select: { slug: true } },
      },
    }),
    db.person.findMany({ where: { published: true }, select: { id: true, slug: true, isDemo: true, nameMl: true, nameEn: true, nameAr: true, alternateNames: true, roleMl: true, roleEn: true, articles: { select: { article: { select: { status: true, era: { select: { slug: true } } } } } }, events: { select: { event: { select: { era: { select: { slug: true } } } } } } } }),
    db.event.findMany({ where: { published: true }, select: { slug: true, isDemo: true, nameMl: true, nameEn: true, yearHijri: true, yearGreg: true, era: { select: { slug: true } }, place: { select: { slug: true } }, people: { select: { person: { select: { nameMl: true, nameEn: true } } } } } }),
    db.place.findMany({ where: { published: true }, select: { slug: true, nameMl: true, nameEn: true, nameAr: true, articles: { select: { article: { select: { status: true, era: { select: { slug: true } } } } } }, events: { select: { era: { select: { slug: true } } } } } }),
    db.topic.findMany({ select: { slug: true, sortOrder: true, nameMl: true, nameEn: true, era: { select: { slug: true } } } }),
    db.glossaryTerm.findMany({ select: { slug: true, termMl: true, termEn: true, termAr: true, shortMl: true, shortEn: true, articles: { select: { article: { select: { status: true, era: { select: { slug: true } } } } } } } }),
    db.quiz.findMany({ where: { published: true }, select: { slug: true, titleMl: true, titleEn: true, article: { select: { status: true, era: { select: { slug: true } } } } } }),
  ]));

export async function loadIndex(): Promise<SearchIndex> {
  const [eras, articles, people, events, places, topics, terms, quizzes] = await indexRows();
  const eraMap = new Map<string, EraRange>(eras.map((e) => [e.slug, e]));
  const docs: Doc[] = [];
  const pubEras = <T extends { article: { status: string; era: { slug: string } } }>(rows: T[]) => rows.filter((r) => r.article.status === "PUBLISHED").map((r) => r.article.era.slug);

  for (const a of articles) {
    const ml = a.translations.find((t) => t.lang === "ml"), en = a.translations.find((t) => t.lang === "en");
    if (!ml && !en) continue;
    const linked = a.people.filter((p) => p.person.published).flatMap((p) => [p.person.nameMl, p.person.nameEn, ...p.person.alternateNames]);
    docs.push(makeDoc({
      kind: "article", slug: a.slug, demo: a.isDemo, href: `/articles/${a.slug}`, title: l(ml?.title, en?.title), eraSlug: a.era.slug, minutes: a.readingMinutes, order: a.sortOrder,
      names: [ml?.title, en?.title], summaries: [ml?.summary, en?.summary], linked,
      eventSlugs: a.events.filter((e) => e.event.published).map((e) => e.event.slug),
    }));
  }
  for (const p of people) {
    const eraSet = [...new Set([...pubEras(p.articles), ...p.events.map((e) => e.event.era?.slug).filter((x): x is string => !!x)])];
    docs.push(makeDoc({ kind: "person", slug: p.slug, demo: p.isDemo, href: `/people/${p.slug}`, title: l(p.nameMl, p.nameEn), meta: l(p.roleMl, p.roleEn), eras: eraSet, names: [p.nameMl, p.nameEn, p.nameAr], alts: p.alternateNames }));
  }
  for (const e of events) {
    docs.push(makeDoc({
      kind: "event", slug: e.slug, demo: e.isDemo, href: `/events/${e.slug}`, title: l(e.nameMl, e.nameEn), meta: yearsMeta(e.yearHijri, e.yearGreg), eraSlug: e.era?.slug,
      yearHijri: e.yearHijri, yearGreg: e.yearGreg, names: [e.nameMl, e.nameEn], linked: e.people.flatMap((p) => [p.person.nameMl, p.person.nameEn]),
    }));
  }
  for (const p of places) {
    const eraSet = [...new Set([...pubEras(p.articles), ...p.events.map((e) => e.era?.slug).filter((x): x is string => !!x)])];
    docs.push(makeDoc({ kind: "place", slug: p.slug, href: `/places/${p.slug}`, title: l(p.nameMl, p.nameEn), eras: eraSet, names: [p.nameMl, p.nameEn, p.nameAr] }));
  }
  for (const t of topics) docs.push(makeDoc({ kind: "topic", slug: t.slug, href: `/eras/${t.era.slug}/topics/${t.slug}`, title: l(t.nameMl, t.nameEn), eraSlug: t.era.slug, order: t.sortOrder, names: [t.nameMl, t.nameEn] }));
  for (const g of terms) docs.push(makeDoc({ kind: "glossary", slug: g.slug, href: `/glossary#${g.slug}`, title: l(g.termMl, g.termEn), eras: [...new Set(pubEras(g.articles))], names: [g.termMl, g.termEn, g.termAr], summaries: [g.shortMl, g.shortEn] }));
  for (const z of quizzes) docs.push(makeDoc({ kind: "quiz", slug: z.slug, href: `/quizzes/${z.slug}`, title: l(z.titleMl, z.titleEn), eras: z.article?.status === "PUBLISHED" ? [z.article.era.slug] : [], names: [z.titleMl, z.titleEn] }));
  // Eras: searchable by name themselves, and their name is low-weight text on everything filed under them,
  // so "seerah" or "rashidun battle" also finds the content of that era (direct title matches still rank first).
  const eraNames = new Map(eras.map((e) => [e.slug, [e.nameMl, e.nameEn]]));
  for (const d of docs) for (const slug of d.eras) d.fields.push(...makeFields(eraNames.get(slug) ?? [], W.linked));
  for (const e of eras) {
    const [from, to] = [yearsMeta(e.startHijri, e.startGreg), yearsMeta(e.endHijri, e.endGreg)];
    const meta = from && to ? { ml: `${from.ml} – ${to.ml}`, en: `${from.en} – ${to.en}` } : undefined;
    docs.push(makeDoc({ kind: "era", slug: e.slug, href: `/eras/${e.slug}`, title: l(e.nameMl, e.nameEn), meta, eras: [e.slug], order: e.sortOrder, names: [e.nameMl, e.nameEn], summaries: [e.introMl, e.introEn] }));
  }
  return buildIndex(docs, eraMap);
}

export async function getSearchIndex(): Promise<SearchIndex> {
  if (cache && Date.now() - cache.at < TTL_MS && cache.version === contentVersion()) return cache.ix;
  const version = contentVersion(); // read before loading: a write during the load makes the next search rebuild
  inflight ??= loadIndex().then((ix) => { cache = { ix, at: Date.now(), version }; return ix; }).finally(() => { inflight = null; });
  return inflight;
}

export type SearchOutcome = { results: SearchResult[]; year?: YearQuery; didYouMean?: string };

/** Safety net: an article unpublished within the cache window must never be shown. */
async function onlyPublished(results: SearchResult[]): Promise<SearchResult[]> {
  const slugs = results.filter((r) => r.kind === "article").map((r) => r.slug);
  if (!slugs.length) return results;
  const ok = new Set((await db.article.findMany({ where: { slug: { in: slugs }, status: "PUBLISHED" }, select: { slug: true } })).map((a) => a.slug));
  return results.filter((r) => r.kind !== "article" || ok.has(r.slug));
}

/** The /search filters used without a search word: everything that matches them. */
export async function browseByFilters(f: SearchFilters): Promise<SearchResult[]> {
  return onlyPublished(browseIndex(await getSearchIndex(), { kind: f.kind, eraSlugs: f.eraSlugs, length: f.length }));
}

export async function runSearch(query: string, f: SearchFilters = {}): Promise<SearchOutcome> {
  const q = query.trim().slice(0, 200);
  if (!q) return { results: [] };
  const ix = await getSearchIndex();
  const filters = { kind: f.kind, eraSlugs: f.eraSlugs, length: f.length };
  const year = parseYearQuery(q);
  let results: SearchResult[] = [];
  let yearShown: YearQuery | undefined;
  if (year) {
    results = searchYear(ix, year, filters);
    if (results.length) yearShown = year;
  }
  if (!yearShown) results = searchIndex(ix, q, filters);
  results = await onlyPublished(results);
  return { results, year: yearShown, didYouMean: results.length || year ? undefined : didYouMean(ix, q, filters) };
}

/** What the home search box does with a query: open one page, or offer a short list to choose from. */
export type HomeSearchOutcome =
  | { go: string; total: number }
  | { choices: SearchResult[]; total: number; didYouMean?: string };

/**
 * Home search box. Opens the page the query names when exactly one page has that name (see directMatches; e.g.
 * "Jeddah" opens the Jeddah place page) or when the search finds only one page. Several pages with that exact name:
 * those pages, to choose from. Otherwise the best results of the normal search (same ranking, filters off, unpublished
 * articles removed), up to `limit`; an empty list means nothing was found. Year queries never jump.
 */
export async function homeSearch(query: string, limit = 8): Promise<HomeSearchOutcome> {
  const q = query.trim().slice(0, 200);
  if (!q) return { choices: [], total: 0 };
  if (!parseYearQuery(q)) {
    let exact = directMatches(await getSearchIndex(), q);
    const slugs = exact.filter((r) => r.kind === "article").map((r) => r.slug);
    if (slugs.length) {
      const ok = new Set((await db.article.findMany({ where: { slug: { in: slugs }, status: "PUBLISHED" }, select: { slug: true } })).map((a) => a.slug));
      exact = exact.filter((r) => r.kind !== "article" || ok.has(r.slug));
    }
    if (exact.length === 1) return { go: exact[0].href, total: 1 };
    if (exact.length > 1) return { choices: exact.slice(0, limit), total: exact.length };
  }
  const { results, didYouMean } = await runSearch(q);
  if (results.length === 1) return { go: results[0].href, total: 1 };
  return { choices: results.slice(0, limit), total: results.length, didYouMean };
}

/** Top queries (results > 0, last 30 days, at least 2 searches). Query text only, never user ids. */
export async function popularSearches(limit = 8): Promise<string[]> {
  const since = new Date(Date.now() - 30 * 86_400_000);
  const rows = await db.searchLog.groupBy({
    by: ["query"], where: { results: { gt: 0 }, createdAt: { gte: since } }, _count: { query: true },
    having: { query: { _count: { gte: 2 } } }, orderBy: { _count: { query: "desc" } }, take: limit * 3,
  });
  const merged = new Map<string, number>();
  for (const r of rows) { const k = r.query.trim().toLowerCase(); merged.set(k, (merged.get(k) ?? 0) + r._count.query); }
  return [...merged.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([q]) => q);
}
