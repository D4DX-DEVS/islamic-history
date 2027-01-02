// Data-access layer over MongoDB (Prisma). Pages import ONLY from here (same signatures as the Step-4 fixture version).
// Public reads expose PUBLISHED articles only — drafts / in-review / approved-but-unpublished never leak (FR-90).
import "server-only";
import { cache } from "react";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { publicBlocks, publicMediaUrl, publicPicture } from "@/lib/media-url";
import { runSearch } from "@/lib/search/service";
import { shared } from "./shared-cache";
import type {
  Article, Banner, Block, Dynasty, Era, GlossaryTerm, HistEvent, HistMap, L10n, LearningPath, Person, PersonCategory, Place, Question, Quiz,
  Reference, SearchFilters, SearchResult, TimelineItem, Topic,
} from "./types";

const l = (ml?: string | null, en?: string | null): L10n => ({ ml: ml ?? "", en: en ?? ml ?? "" });
const lo = (ml?: string | null, en?: string | null): L10n | undefined => (ml || en ? l(ml, en) : undefined);
const PUBLISHED = { status: "PUBLISHED" as const };

// ───────────── eras / topics ─────────────
type EraRow = Prisma.EraGetPayload<object>;
const toEra = (e: EraRow, count: number): Era => ({
  slug: e.slug, order: e.sortOrder, name: l(e.nameMl, e.nameEn), intro: l(e.introMl, e.introEn),
  startHijri: e.startHijri ?? undefined, endHijri: e.endHijri ?? undefined, startGreg: e.startGreg ?? undefined, endGreg: e.endGreg ?? undefined,
  featured: e.featured, articleCount: count,
});
async function articleCounts(): Promise<Map<string, number>> {
  const g = await db.article.groupBy({ by: ["eraId"], where: PUBLISHED, _count: { _all: true } });
  return new Map(g.map((x) => [x.eraId, x._count._all]));
}
async function listErasUncached(): Promise<Era[]> {
  const [rows, counts] = await Promise.all([db.era.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }), articleCounts()]);
  return rows.map((e) => toEra(e, counts.get(e.id) ?? 0));
}
async function getEraUncached(slug: string): Promise<Era | null> {
  const e = await db.era.findUnique({ where: { slug } });
  if (!e || !e.published) return null;
  return toEra(e, await db.article.count({ where: { eraId: e.id, ...PUBLISHED } }));
}
const toTopic = (t: Prisma.TopicGetPayload<{ include: { era: true } }>): Topic => ({ slug: t.slug, eraSlug: t.era.slug, name: l(t.nameMl, t.nameEn) });
const listTopicsUncached = async (eraSlug?: string): Promise<Topic[]> =>
  (await db.topic.findMany({ where: eraSlug ? { era: { slug: eraSlug } } : {}, include: { era: true }, orderBy: { sortOrder: "asc" } })).map(toTopic);
async function getTopicUncached(slug: string): Promise<Topic | null> {
  const t = await db.topic.findUnique({ where: { slug }, include: { era: true } });
  return t ? toTopic(t) : null;
}

// ───────────── articles ─────────────
const articleInclude = {
  era: true, topic: true, audio: true, translations: true, quizzes: { select: { slug: true }, take: 1 },
  references: { include: { reference: true }, orderBy: { order: "asc" } },
  people: { include: { person: { select: { slug: true } } } }, events: { include: { event: { select: { slug: true } } } },
  places: { include: { place: { select: { slug: true } } } }, glossary: { include: { term: { select: { slug: true } } } },
  reviews: { where: { verdict: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 1, include: { reviewer: { select: { name: true } } } },
} satisfies Prisma.ArticleInclude;
type FullRow = Prisma.ArticleGetPayload<{ include: typeof articleInclude }>;
const withCover = { ...articleInclude, cover: true } satisfies Prisma.ArticleInclude;
/** For lists, cards and previous / next links: everything except the article text, which none of them show (`body` is []). */
const cardInclude = { ...articleInclude, translations: { omit: { body: true } } } satisfies Prisma.ArticleInclude;
type ArticleRow = Omit<FullRow, "translations"> & { cover?: Prisma.MediaGetPayload<object> | null; translations: (Omit<FullRow["translations"][number], "body"> & { body?: Prisma.JsonValue })[] };

const toRef = (r: Prisma.ReferenceGetPayload<object>): Reference => ({ id: r.id, kind: r.kind === "WEB" ? "BOOK" : r.kind, title: r.title, author: r.author ?? undefined, volume: r.volume ?? undefined, page: r.page ?? undefined, no: r.number ?? undefined, disputed: r.disputed });
function toArticle(a: ArticleRow): Article {
  const ml = a.translations.find((t) => t.lang === "ml");
  const en = a.translations.find((t) => t.lang === "en");
  const pick = <T,>(f: (t: NonNullable<typeof ml>) => T): { ml?: T; en?: T } => ({ ml: ml ? f(ml) : undefined, en: en ? f(en) : undefined });
  const title = pick((t) => t.title), summary = pick((t) => t.summary ?? ""), kp = pick((t) => t.keyPoints);
  const mlBody = (ml?.body ?? en?.body ?? []) as unknown as Block[];
  // Body blocks carry per-language text (L10n) in the DB document, same shape the reader expects.
  const approval = a.reviews[0];
  return {
    slug: a.slug, eraSlug: a.era.slug, topicSlug: a.topic?.slug, order: a.sortOrder,
    title: l(title.ml, title.en), summary: l(summary.ml, summary.en),
    keyPoints: Array.from({ length: Math.max(kp.ml?.length ?? 0, kp.en?.length ?? 0) }, (_, i) => l(kp.ml?.[i], kp.en?.[i])),
    // Media-library files are delivered through the CDN when it is configured (stored paths stay `/media/<key>`).
    body: publicBlocks(mlBody), readingMinutes: a.readingMinutes, audioUrl: publicMediaUrl(a.audio?.url), ...(a.cover ? { cover: publicPicture(a.cover) } : {}),
    reviewedBy: approval?.reviewer.name ? { name: approval.reviewer.name, date: approval.createdAt.toISOString().slice(0, 10) } : undefined,
    publishedAt: (a.publishedAt ?? a.createdAt).toISOString().slice(0, 10),
    references: a.references.map((r) => toRef(r.reference)),
    personSlugs: a.people.map((x) => x.person.slug), eventSlugs: a.events.map((x) => x.event.slug), placeSlugs: a.places.map((x) => x.place.slug),
    glossarySlugs: a.glossary.map((x) => x.term.slug), quizSlug: a.quizzes[0]?.slug, dailyStory: a.dailyStory, demo: a.isDemo,
  };
}
async function listArticlesUncached(o: { eraSlug?: string; topicSlug?: string; limit?: number } = {}): Promise<Article[]> {
  const rows = await db.article.findMany({
    where: { ...PUBLISHED, ...(o.eraSlug ? { era: { slug: o.eraSlug } } : {}), ...(o.topicSlug ? { topic: { slug: o.topicSlug } } : {}) },
    include: cardInclude, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], take: o.limit,
  });
  return rows.map(toArticle);
}
async function getArticleUncached(slug: string): Promise<Article | null> {
  const a = await db.article.findFirst({ where: { slug, ...PUBLISHED }, include: withCover });
  return a ? toArticle(a) : null;
}
/** How many published articles have narration audio (same test as the reader: an audio file with a non-empty URL). */
async function countArticlesWithAudioUncached(): Promise<number> {
  return db.article.count({ where: { ...PUBLISHED, audio: { is: { url: { not: "" } } } } });
}
/** Several published articles in one query (same filter as getArticle); missing or unpublished slugs are simply absent. */
async function getArticlesBySlugsUncached(slugs: string[]): Promise<Article[]> {
  if (slugs.length === 0) return [];
  return (await db.article.findMany({ where: { slug: { in: slugs }, ...PUBLISHED }, include: cardInclude })).map(toArticle);
}
/** FR-19: previous/next follow the era's order (published only). */
async function getAdjacentArticlesUncached(slug: string): Promise<{ prev: Article | null; next: Article | null }> {
  const a = await db.article.findFirst({ where: { slug, ...PUBLISHED }, select: { eraId: true } });
  if (!a) return { prev: null, next: null };
  // Order by slug only (no bodies), then load just the two neighbours in full: same result, far less data per page view.
  const list = await db.article.findMany({ where: { eraId: a.eraId, ...PUBLISHED }, select: { slug: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  const i = list.findIndex((x) => x.slug === slug);
  const prevSlug = list[i - 1]?.slug, nextSlug = list[i + 1]?.slug;
  const want = [prevSlug, nextSlug].filter((x): x is string => !!x);
  const rows = want.length ? await db.article.findMany({ where: { slug: { in: want }, ...PUBLISHED }, include: cardInclude }) : [];
  const bySlug = new Map(rows.map((r) => [r.slug, toArticle(r)]));
  return { prev: prevSlug ? bySlug.get(prevSlug) ?? null : null, next: nextSlug ? bySlug.get(nextSlug) ?? null : null };
}
const getRecentArticlesUncached = async (limit = 6): Promise<Article[]> =>
  (await db.article.findMany({ where: PUBLISHED, include: cardInclude, orderBy: { publishedAt: "desc" }, take: limit })).map(toArticle);
async function getFeaturedArticleUncached(): Promise<Article | null> {
  const a = (await db.article.findFirst({ where: { ...PUBLISHED, featuredOn: { not: null } }, include: cardInclude, orderBy: { featuredOn: "desc" } }))
    ?? (await db.article.findFirst({ where: PUBLISHED, include: cardInclude, orderBy: { sortOrder: "asc" } }));
  return a ? toArticle(a) : null;
}
async function getDailyStoryUncached(): Promise<Article | null> {
  const a = await db.article.findFirst({ where: { ...PUBLISHED, dailyStory: true }, include: cardInclude });
  return a ? toArticle(a) : null;
}

// ───────────── people / events / places / dynasties ─────────────
const personInclude = {
  relationsFrom: { include: { to: { select: { slug: true } } } },
  teachers: { include: { teacher: { select: { slug: true } } } }, students: { include: { student: { select: { slug: true } } } },
  events: { include: { event: { select: { slug: true } } } },
  articles: { include: { article: { select: { slug: true, status: true } } } }, birthPlace: { select: { slug: true } },
} satisfies Prisma.PersonInclude;
const toPerson = (p: Prisma.PersonGetPayload<{ include: typeof personInclude }>): Person => ({
  slug: p.slug, demo: p.isDemo, name: l(p.nameMl, p.nameEn), nameAr: p.nameAr ?? undefined, alternateNames: p.alternateNames, kunya: p.kunya ?? undefined,
  title: lo(p.titleMl, p.titleEn), category: p.category, birthHijri: p.birthHijri ?? undefined, deathHijri: p.deathHijri ?? undefined,
  birthGreg: p.birthGreg ?? undefined, deathGreg: p.deathGreg ?? undefined, role: l(p.roleMl, p.roleEn), bio: l(p.bioMl, p.bioEn),
  relations: p.relationsFrom.map((r) => ({ kind: r.kind, slug: r.to.slug })),
  teacherSlugs: p.teachers.map((t) => t.teacher.slug), studentSlugs: p.students.map((s) => s.student.slug),
  eventSlugs: p.events.map((e) => e.event.slug), articleSlugs: p.articles.filter((a) => a.article.status === "PUBLISHED").map((a) => a.article.slug),
  placeSlugs: p.birthPlace ? [p.birthPlace.slug] : [],
});
async function listPeopleUncached(o: { category?: PersonCategory } = {}): Promise<Person[]> {
  return (await db.person.findMany({ where: { published: true, ...(o.category ? { category: o.category } : {}) }, include: personInclude, orderBy: { nameEn: "asc" } })).map(toPerson);
}
/** Several published people in one query; missing or unpublished slugs are simply absent. */
async function getPeopleBySlugsUncached(slugs: string[]): Promise<Person[]> {
  if (slugs.length === 0) return [];
  return (await db.person.findMany({ where: { slug: { in: slugs }, published: true }, include: personInclude })).map(toPerson);
}
async function getPersonUncached(slug: string): Promise<Person | null> {
  const p = await db.person.findFirst({ where: { slug, published: true }, include: personInclude });
  return p ? toPerson(p) : null;
}

const eventInclude = {
  era: { select: { slug: true } }, place: { select: { slug: true } }, people: { include: { person: { select: { slug: true } } } },
  articles: { include: { article: { select: { slug: true, status: true } } } },
} satisfies Prisma.EventInclude;
const toEvent = (e: Prisma.EventGetPayload<{ include: typeof eventInclude }>): HistEvent => ({
  slug: e.slug, demo: e.isDemo, eraSlug: e.era?.slug ?? "", name: l(e.nameMl, e.nameEn), type: e.type, region: e.region ?? undefined,
  yearHijri: e.yearHijri ?? undefined, hijriMonth: e.hijriMonth ?? undefined, hijriDay: e.hijriDay ?? undefined, yearGreg: e.yearGreg ?? undefined,
  placeSlug: e.place?.slug, description: l(e.descriptionMl, e.descriptionEn), causes: lo(e.causesMl, e.causesEn), outcome: lo(e.outcomeMl, e.outcomeEn),
  significance: lo(e.significanceMl, e.significanceEn), personSlugs: e.people.map((p) => p.person.slug),
  articleSlugs: e.articles.filter((a) => a.article.status === "PUBLISHED").map((a) => a.article.slug), inTimeline: true,
});
async function listEventsUncached(o: { eraSlug?: string } = {}): Promise<HistEvent[]> {
  return (await db.event.findMany({ where: { published: true, ...(o.eraSlug ? { era: { slug: o.eraSlug } } : {}) }, include: eventInclude, orderBy: [{ yearHijri: "asc" }] })).sort(byYear).map(toEvent);
}
async function getEventUncached(slug: string): Promise<HistEvent | null> {
  const e = await db.event.findFirst({ where: { slug, published: true }, include: eventInclude });
  return e ? toEvent(e) : null;
}
/** All published events in one Hijri month (one query; the calendar groups them by day instead of asking per day). */
async function getEventsInHijriMonthUncached(hijriMonth: number): Promise<HistEvent[]> {
  return (await db.event.findMany({ where: { published: true, hijriMonth }, include: eventInclude })).map(toEvent);
}
/** FR-60: events on a given Hijri month/day. */
async function getOnThisDayUncached(hijriMonth: number, hijriDay: number): Promise<HistEvent[]> {
  return (await db.event.findMany({ where: { published: true, hijriMonth, hijriDay }, include: eventInclude })).map(toEvent);
}

const placeInclude = { events: { select: { slug: true } }, births: { select: { slug: true } } } satisfies Prisma.PlaceInclude;
const toPlace = (p: Prisma.PlaceGetPayload<{ include: typeof placeInclude }>): Place => ({
  slug: p.slug, demo: p.isDemo, name: l(p.nameMl, p.nameEn), nameAr: p.nameAr ?? undefined, region: p.region ?? undefined, lat: p.lat ?? undefined, lng: p.lng ?? undefined,
  description: l(p.descriptionMl, p.descriptionEn), history: lo(p.historyMl, p.historyEn), eventSlugs: p.events.map((e) => e.slug), personSlugs: p.births.map((x) => x.slug),
});
const listPlacesUncached = async (): Promise<Place[]> => (await db.place.findMany({ where: { published: true }, include: placeInclude, orderBy: { nameEn: "asc" } })).map(toPlace);
async function getPlaceUncached(slug: string): Promise<Place | null> {
  const p = await db.place.findFirst({ where: { slug, published: true }, include: placeInclude });
  return p ? toPlace(p) : null;
}

const toDynasty = (d: Prisma.DynastyGetPayload<{ include: { era: true; rulers: { include: { person: true } } } }>): Dynasty => ({
  slug: d.slug, eraSlug: d.era?.slug, name: l(d.nameMl, d.nameEn), startHijri: d.startHijri ?? undefined, endHijri: d.endHijri ?? undefined,
  capital: d.capital ?? undefined, description: l(d.descriptionMl, d.descriptionEn), rulerSlugs: d.rulers.sort((a, b) => a.order - b.order).map((r) => r.person.slug),
});
const dynInc = { era: true, rulers: { include: { person: true } } } as const;
const listDynastiesUncached = async (): Promise<Dynasty[]> => (await db.dynasty.findMany({ include: dynInc, orderBy: { startHijri: "asc" } })).map(toDynasty);
async function getDynastyUncached(slug: string): Promise<Dynasty | null> {
  const d = await db.dynasty.findUnique({ where: { slug }, include: dynInc });
  return d ? toDynasty(d) : null;
}

// ───────────── glossary / maps / timeline ─────────────
const toTerm = (g: Prisma.GlossaryTermGetPayload<{ include: { articles: { include: { article: { select: { slug: true; status: true } } } } } }>): GlossaryTerm => ({
  slug: g.slug, term: l(g.termMl, g.termEn), termAr: g.termAr ?? undefined, short: l(g.shortMl, g.shortEn), full: lo(g.fullMl, g.fullEn),
  articleSlugs: g.articles.filter((a) => a.article.status === "PUBLISHED").map((a) => a.article.slug),
});
const termInc = { articles: { include: { article: { select: { slug: true, status: true } } } } } as const;
async function listGlossaryUncached(): Promise<GlossaryTerm[]> {
  return (await db.glossaryTerm.findMany({ include: termInc })).map(toTerm).sort((a, b) => a.term.ml.localeCompare(b.term.ml, "ml"));
}
async function getGlossaryTermUncached(slug: string): Promise<GlossaryTerm | null> {
  const g = await db.glossaryTerm.findUnique({ where: { slug }, include: termInc });
  return g ? toTerm(g) : null;
}

const mapInc = { era: { select: { slug: true } }, markers: { include: { event: { select: { slug: true } }, place: { select: { slug: true } } } }, routes: true } as const;
const toMap = (m: Prisma.HistoricalMapGetPayload<{ include: typeof mapInc }>): HistMap => ({
  slug: m.slug, eraSlug: m.era?.slug, name: l(m.nameMl, m.nameEn), centerLat: m.centerLat, centerLng: m.centerLng, zoom: m.zoom,
  pins: m.markers.map((k) => ({ eventSlug: k.event?.slug, placeSlug: k.place?.slug, label: l(k.labelMl, k.labelEn), lat: k.lat, lng: k.lng })),
  routes: m.routes.map((r) => ({ name: l(r.nameMl, r.nameEn), kind: r.kind, path: r.path as [number, number][] })),
});
const listMapsUncached = async (): Promise<HistMap[]> => (await db.historicalMap.findMany({ include: mapInc })).map(toMap);
async function getMapUncached(slug: string): Promise<HistMap | null> {
  const m = await db.historicalMap.findUnique({ where: { slug }, include: mapInc });
  return m ? toMap(m) : null;
}

/** Sorts by date. A record with only a Gregorian year is placed among the Hijri ones, not before them all; undated ones stay first. */
const onOneScale = (x: { yearHijri: number | null; yearGreg: number | null }) => (x.yearHijri != null ? x.yearHijri * 0.970229 + 621.54 : x.yearGreg ?? -10000);
const byYear = (a: Parameters<typeof onOneScale>[0], b: Parameters<typeof onOneScale>[0]) => onOneScale(a) - onOneScale(b);

async function getTimelineUncached(f: { eraSlug?: string; type?: string; region?: string } = {}): Promise<TimelineItem[]> {
  const rows = await db.timelineItem.findMany({
    where: { ...(f.eraSlug ? { era: { slug: f.eraSlug } } : {}), ...(f.type ? { type: f.type as Prisma.EnumEventTypeFilter["equals"] } : {}), ...(f.region ? { region: f.region } : {}), OR: [{ event: null }, { event: { published: true } }] },
    include: { event: { select: { slug: true, nameMl: true, nameEn: true, yearHijri: true, yearGreg: true } }, era: { select: { slug: true } } },
    orderBy: [{ yearHijri: "asc" }, { sortOrder: "asc" }],
  });
  const dated = rows.map((t) => ({ ...t, yearHijri: t.yearHijri ?? t.event?.yearHijri ?? null, yearGreg: t.yearGreg ?? t.event?.yearGreg ?? null }));
  return dated.sort(byYear).map((t) => ({
    slug: t.event?.slug ?? t.id, name: l(t.titleMl ?? t.event?.nameMl, t.titleEn ?? t.event?.nameEn), yearHijri: t.yearHijri ?? t.event?.yearHijri ?? undefined,
    yearGreg: t.yearGreg ?? t.event?.yearGreg ?? undefined, eraSlug: t.era.slug, type: t.type, region: t.region ?? undefined, href: t.event ? `/events/${t.event.slug}` : "/timeline",
  }));
}

// ───────────── quizzes / paths ─────────────
const quizInc = { article: { select: { slug: true } }, questions: { orderBy: { sortOrder: "asc" }, include: { answers: { orderBy: { sortOrder: "asc" } } } } } as const;
function toQuestion(q: Prisma.QuizGetPayload<{ include: typeof quizInc }>["questions"][number], articleSlugById: Map<string, string>): Question {
  const base = { id: q.id, prompt: l(q.promptMl, q.promptEn), explanation: l(q.explanationMl, q.explanationEn), articleSlug: q.linkArticleId ? articleSlugById.get(q.linkArticleId) : undefined };
  switch (q.type) {
    case "MCQ": return { ...base, type: "MCQ", options: q.answers.map((a) => ({ id: a.id, text: l(a.textMl, a.textEn) })), correct: q.answers.find((a) => a.isCorrect)?.id ?? "" };
    case "TRUE_FALSE": return { ...base, type: "TRUE_FALSE", correct: q.answers[0]?.isCorrect ?? true };
    case "MATCH_PAIRS": return { ...base, type: "MATCH_PAIRS", pairs: q.answers.map((a) => ({ left: l(a.textMl, a.textEn), right: l(a.matchMl, a.matchEn) })) };
    default: return { ...base, type: "ORDER_EVENTS", items: q.answers.map((a) => l(a.textMl, a.textEn)) };
  }
}
async function toQuiz(z: Prisma.QuizGetPayload<{ include: typeof quizInc }>): Promise<Quiz> {
  const ids = [...new Set(z.questions.map((q) => q.linkArticleId).filter((x): x is string => !!x))];
  const arts = ids.length ? await db.article.findMany({ where: { id: { in: ids }, ...PUBLISHED }, select: { id: true, slug: true } }) : [];
  const map = new Map(arts.map((a) => [a.id, a.slug]));
  return { slug: z.slug, demo: z.isDemo, title: l(z.titleMl, z.titleEn), articleSlug: z.article?.slug, questions: z.questions.map((q) => toQuestion(q, map)) };
}
async function getQuizUncached(slug: string): Promise<Quiz | null> {
  const z = await db.quiz.findFirst({ where: { slug, published: true }, include: quizInc });
  return z ? toQuiz(z) : null;
}
async function listQuizzesUncached(): Promise<Quiz[]> {
  return Promise.all((await db.quiz.findMany({ where: { published: true }, include: quizInc })).map(toQuiz));
}

const pathInc = { items: { orderBy: { sortOrder: "asc" }, include: { article: { select: { slug: true } }, quiz: { select: { slug: true } } } } } as const;
const toPath = (p: Prisma.LearningPathGetPayload<{ include: typeof pathInc }>): LearningPath => {
  const items = p.items.flatMap((i): LearningPath["items"] => (i.article ? [{ kind: "article", slug: i.article.slug }] : i.quiz ? [{ kind: "quiz", slug: i.quiz.slug }] : []));
  return { slug: p.slug, demo: p.isDemo, title: l(p.titleMl, p.titleEn), description: l(p.descriptionMl, p.descriptionEn), itemCount: items.length, certificate: p.certificate, featured: p.featured, items };
};
const listPathsUncached = async (): Promise<LearningPath[]> => (await db.learningPath.findMany({ where: { published: true }, include: pathInc })).map(toPath);
async function getPathUncached(slug: string): Promise<LearningPath | null> {
  const p = await db.learningPath.findFirst({ where: { slug, published: true }, include: pathInc });
  return p ? toPath(p) : null;
}

async function listBannersUncached(): Promise<Banner[]> {
  const now = new Date();
  const rows = await db.banner.findMany({ where: { active: true, OR: [{ startsAt: null }, { startsAt: { lte: now } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] }, orderBy: { sortOrder: "asc" } });
  return rows.map((b) => ({ id: b.id, title: l(b.titleMl, b.titleEn), subtitle: lo(b.subtitleMl, b.subtitleEn), href: b.linkUrl ?? undefined }));
}

// ───────────── search (Step 8: phonetic / Manglish / Arabic / year search lives in src/lib/search; this keeps the Step-5 signature) ─────────────
export async function search(query: string, f: SearchFilters = {}): Promise<SearchResult[]> {
  return (await runSearch(query, f)).results;
}

/** Library data is per-user; empty until auth exists (Step 6). */
export const getLibrary = async () => ({ bookmarks: [] as string[], history: [] as string[], lists: [] as { id: string; name: string; articleSlugs: string[] }[], highlights: [] as unknown[], notes: [] as unknown[], quizProgress: [] as unknown[] });

// Kept between requests (see shared-cache.ts) and asked for once per request. Banners are the exception: which ones show
// depends on the current time, so they are only remembered within a request.
export const listEras = shared("listEras", listErasUncached);
export const getEra = shared("getEra", getEraUncached);
export const listTopics = shared("listTopics", listTopicsUncached);
export const getTopic = shared("getTopic", getTopicUncached);
export const getArticle = shared("getArticle", getArticleUncached);
export const getAdjacentArticles = shared("getAdjacentArticles", getAdjacentArticlesUncached);
export const getRecentArticles = shared("getRecentArticles", getRecentArticlesUncached);
export const getFeaturedArticle = shared("getFeaturedArticle", getFeaturedArticleUncached);
export const getDailyStory = shared("getDailyStory", getDailyStoryUncached);
export const getPerson = shared("getPerson", getPersonUncached);
export const getEvent = shared("getEvent", getEventUncached);
export const getEventsInHijriMonth = shared("getEventsInHijriMonth", getEventsInHijriMonthUncached);
export const getOnThisDay = shared("getOnThisDay", getOnThisDayUncached, 2);
export const listPlaces = shared("listPlaces", listPlacesUncached);
export const getPlace = shared("getPlace", getPlaceUncached);
export const listDynasties = shared("listDynasties", listDynastiesUncached);
export const getDynasty = shared("getDynasty", getDynastyUncached);
export const listGlossary = shared("listGlossary", listGlossaryUncached);
export const getGlossaryTerm = shared("getGlossaryTerm", getGlossaryTermUncached);
export const listMaps = shared("listMaps", listMapsUncached);
export const getMap = shared("getMap", getMapUncached);
export const getQuiz = shared("getQuiz", getQuizUncached);
export const listQuizzes = shared("listQuizzes", listQuizzesUncached);
export const listPaths = shared("listPaths", listPathsUncached);
export const getPath = shared("getPath", getPathUncached);
export const listBanners = cache(listBannersUncached);
export const listArticles = shared("listArticles", listArticlesUncached);
export const countArticlesWithAudio = shared("countArticlesWithAudio", countArticlesWithAudioUncached);
export const getArticlesBySlugs = shared("getArticlesBySlugs", getArticlesBySlugsUncached);
export const listPeople = shared("listPeople", listPeopleUncached);
export const getPeopleBySlugs = shared("getPeopleBySlugs", getPeopleBySlugsUncached);
export const listEvents = shared("listEvents", listEventsUncached);
export const getTimeline = shared("getTimeline", getTimelineUncached);
