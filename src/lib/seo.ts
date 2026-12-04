// Pure SEO helpers (no server-only / DB imports so they are unit-testable). See docs/seo.md.
import { stripInline } from "@/lib/blocks";
import type { Article, Block, L10n } from "@/lib/content/types";

export const SITE_NAME = "ഇസ്‌ലാമിക ചരിത്രം · Islamic History";
export const SHARE_QUOTE_MAX = 300;
export const SHARE_QUOTE_MIN = 3;

/** Absolute URL for a path. `base` is APP_URL; trailing slashes on base and a missing leading slash on path are tolerated. */
export function absoluteUrl(base: string, path: string): string {
  const b = base.replace(/\/+$/, "");
  const p = path === "" || path === "/" ? "" : path.startsWith("/") ? path : `/${path}`;
  return `${b}${p}`;
}

/** Trim to `max` chars on a word boundary where possible, adding an ellipsis when cut. Collapses whitespace. */
export function clip(text: string, max = 160): string {
  const s = text.replace(/\s+/g, " ").trim();
  const chars = [...s];
  if (chars.length <= max) return s;
  const cut = chars.slice(0, max - 1).join("");
  const sp = cut.lastIndexOf(" ");
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trimEnd()}…`;
}

/** Whitespace/Unicode normalisation used to compare a user excerpt with article text. */
export function normalizeText(s: string): string {
  return s.normalize("NFC").replace(/[​﻿]/g, "").replace(/\s+/g, " ").trim();
}

/** satori has no glyph for ZWNJ/ZWJ in the Malayalam font (draws a stray bar), so strip them for image rendering only. */
export const forCard = (s: string): string => s.replace(/[‌‍]/g, "");

/** True if the text has any Malayalam-block character. Server-side satori cannot shape pre-base vowel signs, so such text is never drawn on the server. */
export const hasMalayalam = (s: string): boolean => /[ഀ-ൿ]/.test(s);

const l = (v: L10n | undefined): string[] => (v ? [v.ml, v.en].filter(Boolean).map((x) => stripInline(x)) : []);

/** All reader-visible text of an article (title, summary, key points, body) in both languages, as separate chunks. */
export function articleTextChunks(a: Pick<Article, "title" | "summary" | "keyPoints" | "body">): string[] {
  const out: string[] = [...l(a.title), ...l(a.summary), ...a.keyPoints.flatMap(l)];
  const walk = (b: Block) => {
    switch (b.type) {
      case "heading": case "paragraph": case "quote": out.push(...l(b.text)); break;
      case "quran": case "hadith": out.push(...l(b.translation)); break;
      case "list": for (const it of b.items) out.push(...l(it)); break;
      case "table": for (const r of b.rows) for (const c of r) out.push(...l(c)); break;
      default: break;
    }
  };
  a.body.forEach(walk);
  return out;
}

export type QuoteCheck = { ok: true; quote: string } | { ok: false; reason: "EMPTY" | "TOO_LONG" | "NOT_IN_ARTICLE" };

/** FR-57: the card may only carry text that really appears in the published article. A quote must sit inside ONE chunk (no stitching across blocks). */
export function validateShareQuote(q: string, chunks: string[]): QuoteCheck {
  const quote = normalizeText(q);
  const len = [...quote].length;
  if (len < SHARE_QUOTE_MIN) return { ok: false, reason: "EMPTY" };
  if (len > SHARE_QUOTE_MAX) return { ok: false, reason: "TOO_LONG" };
  return chunks.some((c) => normalizeText(c).includes(quote)) ? { ok: true, quote } : { ok: false, reason: "NOT_IN_ARTICLE" };
}

export type PageSeo = {
  title: string; description?: string; path: string; base: string;
  noindex?: boolean; type?: "website" | "article"; image?: string; publishedTime?: string; locale: "ml" | "en";
};

/** Builds a Next `Metadata`-compatible object. Structurally typed so this file stays framework-free. */
export function buildMetadata(p: PageSeo) {
  const url = absoluteUrl(p.base, p.path);
  const description = p.description ? clip(p.description, 160) : undefined;
  const images = p.image ? [{ url: p.image, width: 1080, height: 1080 }] : undefined;
  return {
    title: p.title,
    ...(description ? { description } : {}),
    alternates: { canonical: url },
    ...(p.noindex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      title: p.title, ...(description ? { description } : {}), url, siteName: SITE_NAME, locale: p.locale === "ml" ? "ml_IN" : "en_US",
      type: p.type ?? ("website" as const), ...(p.type === "article" && p.publishedTime ? { publishedTime: p.publishedTime } : {}), ...(images ? { images } : {}),
    },
    twitter: { card: images ? ("summary_large_image" as const) : ("summary" as const), title: p.title, ...(description ? { description } : {}), ...(p.image ? { images: [p.image] } : {}) },
  };
}

export type Crumb = { name: string; path: string };
export function breadcrumbJsonLd(base: string, crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absoluteUrl(base, c.path) })),
  };
}

const drop = (o: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "" && v !== null));

/** No author / rating / review fields: only what the data really has. */
export function articleJsonLd(o: { base: string; path: string; headline: string; description?: string; datePublished?: string; image?: string; inLanguage: string }) {
  return drop({
    "@context": "https://schema.org", "@type": "Article", headline: o.headline, description: o.description,
    datePublished: o.datePublished, image: o.image, inLanguage: o.inLanguage, mainEntityOfPage: absoluteUrl(o.base, o.path),
    publisher: { "@type": "Organization", name: SITE_NAME },
  });
}
export function personJsonLd(o: { base: string; path: string; name: string; description?: string; alternateNames?: string[]; birthYear?: number; deathYear?: number }) {
  return drop({
    "@context": "https://schema.org", "@type": "Person", name: o.name, description: o.description, url: absoluteUrl(o.base, o.path),
    alternateName: o.alternateNames?.length ? o.alternateNames : undefined,
    birthDate: o.birthYear ? String(o.birthYear) : undefined, deathDate: o.deathYear ? String(o.deathYear) : undefined,
  });
}
export function eventJsonLd(o: { base: string; path: string; name: string; description?: string; year?: number; placeName?: string }) {
  return drop({
    "@context": "https://schema.org", "@type": "Event", name: o.name, description: o.description, url: absoluteUrl(o.base, o.path),
    startDate: o.year ? String(o.year) : undefined,
    location: o.placeName ? { "@type": "Place", name: o.placeName } : undefined,
  });
}
export function placeJsonLd(o: { base: string; path: string; name: string; description?: string; lat?: number; lng?: number }) {
  return drop({
    "@context": "https://schema.org", "@type": "Place", name: o.name, description: o.description, url: absoluteUrl(o.base, o.path),
    geo: o.lat != null && o.lng != null ? { "@type": "GeoCoordinates", latitude: o.lat, longitude: o.lng } : undefined,
  });
}

/** Serialise for <script type="application/ld+json">: escape `<` so content can never close the tag. */
export const jsonLdString = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c");

/** Static, indexable public paths. Auth/account/API areas are excluded (see robots). */
export const STATIC_PATHS = ["/", "/explore", "/timeline", "/glossary", "/people", "/places", "/events", "/eras", "/dynasties", "/maps", "/paths", "/quizzes", "/calendar", "/on-this-day", "/search", "/about", "/contact", "/privacy", "/donate"] as const;
export const DISALLOWED_PATHS = ["/admin", "/api", "/library", "/settings", "/sign-in", "/sign-up"] as const;
