// Content contracts used by every public page. Step 4 implements them over DEMO fixtures
// (src/lib/content/fixtures.ts); Step 5 re-implements repo.ts over Prisma with the same types.
import type { Locale } from "@/i18n/messages";

export type L10n = { ml: string; en: string };
export const tr = (v: L10n | undefined, locale: Locale): string => (v ? v[locale] || v.ml : "");

export type Block =
  | { id: string; type: "heading"; level: 2 | 3; text: L10n }
  | { id: string; type: "paragraph"; text: L10n }
  | { id: string; type: "quran"; arabic: string; translation: L10n; ref: string } // ref e.g. "2:255" — only real, verified refs
  | { id: string; type: "hadith"; arabic?: string; translation: L10n; ref: string }
  | { id: string; type: "quote"; text: L10n; cite?: string }
  | { id: string; type: "entity"; kind: "person" | "event" | "place"; slug: string }
  // Added by the CMS editor (Step 7). Text fields accept the inline markers **bold**, *italic*, [text](url).
  | { id: string; type: "list"; ordered: boolean; items: L10n[] }
  | ({ id: string; type: "image" } & ImageRef)
  | { id: string; type: "gallery"; images: ImageRef[] }
  | { id: string; type: "audio" | "video"; source: "media" | "youtube"; mediaId?: string; url: string; caption: L10n }
  | { id: string; type: "table"; header: boolean; rows: L10n[][] }
  | { id: string; type: "map"; slug: string; label?: L10n }
  | { id: string; type: "timeline"; eraSlug: string; label?: L10n }
  | { id: string; type: "reference"; referenceId: string; label?: string };

export type ImageRef = { mediaId?: string; url: string; alt: L10n; caption: L10n; credit?: string };

export type Era = {
  slug: string; order: number; name: L10n; intro: L10n;
  startHijri?: number; endHijri?: number; startGreg?: number; endGreg?: number; featured?: boolean;
  articleCount: number;
};
export type Topic = { slug: string; eraSlug: string; name: L10n };
export type Reference = { id: string; kind: "QURAN" | "HADITH" | "BOOK"; title: string; author?: string; volume?: string; page?: string; no?: string; disputed?: boolean };
export type Article = {
  slug: string; eraSlug: string; topicSlug?: string; order: number;
  title: L10n; summary: L10n; keyPoints: L10n[]; body: Block[]; readingMinutes: number;
  /** Loaded for the article page only, not for lists and cards. */ cover?: ImageRef;
  audioUrl?: string; reviewedBy?: { name: string; date: string }; // only set from a real approval record
  publishedAt: string; references: Reference[]; personSlugs: string[]; eventSlugs: string[]; placeSlugs: string[]; glossarySlugs: string[];
  quizSlug?: string; dailyStory?: boolean; demo?: boolean;
};
export type PersonCategory = "PROPHET" | "SAHABA" | "AHL_BAYT" | "CALIPH" | "SCHOLAR" | "RULER" | "SCIENTIST" | "KERALA_FIGURE" | "OTHER";
export type Person = {
  demo?: boolean; // sample-content flag (isDemo)
  slug: string; name: L10n; nameAr?: string; alternateNames: string[]; kunya?: string; title?: L10n; category: PersonCategory;
  birthHijri?: number; deathHijri?: number; birthGreg?: number; deathGreg?: number; role: L10n; bio: L10n;
  relations: { kind: "FATHER" | "MOTHER" | "SPOUSE" | "CHILD" | "SIBLING" | "OTHER"; slug: string }[];
  teacherSlugs: string[]; studentSlugs: string[]; eventSlugs: string[]; articleSlugs: string[]; placeSlugs: string[];
};
export type EventType = "BATTLE" | "TREATY" | "CONQUEST" | "FOUNDING" | "MIGRATION" | "SCHOLARLY" | "RELIGIOUS" | "OTHER";
export type HistEvent = {
  demo?: boolean; // sample-content flag (isDemo)
  slug: string; eraSlug: string; name: L10n; type: EventType; region?: string;
  yearHijri?: number; hijriMonth?: number; hijriDay?: number; yearGreg?: number;
  placeSlug?: string; description: L10n; causes?: L10n; outcome?: L10n; significance?: L10n;
  personSlugs: string[]; articleSlugs: string[]; inTimeline: boolean;
};
export type Place = { demo?: boolean; slug: string; name: L10n; nameAr?: string; region?: string; lat?: number; lng?: number; description: L10n; history?: L10n; eventSlugs: string[]; personSlugs: string[] };
export type Dynasty = { slug: string; eraSlug?: string; name: L10n; startHijri?: number; endHijri?: number; capital?: string; description: L10n; rulerSlugs: string[] };
export type GlossaryTerm = { slug: string; term: L10n; termAr?: string; short: L10n; full?: L10n; articleSlugs: string[] };
export type MapPin = { eventSlug?: string; placeSlug?: string; label: L10n; lat: number; lng: number };
export type HistMap = { slug: string; eraSlug?: string; name: L10n; centerLat: number; centerLng: number; zoom: number; pins: MapPin[]; routes: { name: L10n; kind: string; path: [number, number][] }[] };

export type QuestionType = "MCQ" | "TRUE_FALSE" | "MATCH_PAIRS" | "ORDER_EVENTS";
export type Question =
  | { id: string; type: "MCQ"; prompt: L10n; options: { id: string; text: L10n }[]; correct: string; explanation: L10n; articleSlug?: string }
  | { id: string; type: "TRUE_FALSE"; prompt: L10n; correct: boolean; explanation: L10n; articleSlug?: string }
  | { id: string; type: "MATCH_PAIRS"; prompt: L10n; pairs: { left: L10n; right: L10n }[]; explanation: L10n; articleSlug?: string }
  | { id: string; type: "ORDER_EVENTS"; prompt: L10n; items: L10n[]; explanation: L10n; articleSlug?: string }; // items listed in the CORRECT order
export type Quiz = { demo?: boolean; slug: string; title: L10n; articleSlug?: string; questions: Question[] };
export type LearningPath = { demo?: boolean; slug: string; title: L10n; description: L10n; itemCount: number; certificate: boolean; featured?: boolean; items: { kind: "article" | "quiz"; slug: string }[] };

export type SearchKind = "era" | "article" | "person" | "event" | "place" | "topic" | "glossary" | "quiz";
export type SearchResult = { kind: SearchKind; slug: string; demo?: boolean; href: string; title: L10n; meta?: L10n; eraSlug?: string; minutes?: number };
export type SearchFilters = { kind?: SearchKind | "all"; eraSlugs?: string[]; length?: "short" | "medium" | "long"; yearFrom?: number; yearTo?: number };

export type TimelineItem = { slug: string; name: L10n; yearHijri?: number; yearGreg?: number; eraSlug: string; type: EventType; region?: string; href: string };
export type Banner = { id: string; title: L10n; subtitle?: L10n; href?: string };
