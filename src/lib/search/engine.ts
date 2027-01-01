// Pure in-memory search engine (no DB): index building from plain records, ranking, filters, year search, "did you mean".
import type { L10n, SearchKind, SearchResult } from "@/lib/content/types";
import { editDistance, queryTokens, tokenize, type Tok } from "./phonetic";
import { convertRange, type YearQuery } from "./year";

export type Field = { w: number; toks: Tok[]; fullP: string; fullS: string };
export type EraRange = { startHijri?: number | null; endHijri?: number | null; startGreg?: number | null; endGreg?: number | null };
export type Doc = {
  kind: SearchKind; slug: string; href: string; title: L10n; meta?: L10n; eraSlug?: string; eras: string[]; minutes?: number; demo?: boolean;
  fields: Field[]; yearHijri?: number | null; yearGreg?: number | null; eventSlugs?: string[];
  /** Editorial position (era; article within its era); only used when browsing by filters. */
  order?: number;
};
export type SearchIndex = { docs: Doc[]; eras: Map<string, EraRange>; vocab: Map<string, { display: string; n: number }>; builtAt: number };

export const W = { title: 1, alt: 0.95, summary: 0.45, linked: 0.35 } as const;
export const KIND_RANK: Record<SearchKind, number> = { era: -1, article: 0, person: 1, event: 2, place: 3, topic: 4, glossary: 5, quiz: 6 };

export function makeField(text: string, w: number): Field | null {
  const toks = tokenize(text);
  if (!toks.length) return null;
  return { w, toks, fullP: toks.map((t) => t.p).join(" "), fullS: toks.map((t) => t.s).join(" ") };
}
export const makeFields = (texts: (string | null | undefined)[], w: number): Field[] =>
  texts.map((t) => (t ? makeField(t, w) : null)).filter((f): f is Field => !!f);

export type DocInput = Omit<Doc, "fields" | "eras"> & { eras?: string[]; names: (string | null | undefined)[]; alts?: (string | null | undefined)[]; summaries?: (string | null | undefined)[]; linked?: (string | null | undefined)[] };
export function makeDoc(i: DocInput): Doc {
  const { names, alts, summaries, linked, eras, ...rest } = i;
  return { ...rest, eras: eras ?? (i.eraSlug ? [i.eraSlug] : []), fields: [...makeFields(names, W.title), ...makeFields(alts ?? [], W.alt), ...makeFields((summaries ?? []).map((s) => s?.slice(0, 300)), W.summary), ...makeFields(linked ?? [], W.linked)] };
}

export function buildIndex(docs: Doc[], eras: Map<string, EraRange>, now = Date.now()): SearchIndex {
  const vocab = new Map<string, { display: string; n: number }>();
  for (const d of docs) for (const f of d.fields) {
    if (f.w < W.alt) continue;
    for (const t of f.toks) {
      if (t.p.length < 3) continue;
      const v = vocab.get(t.p);
      if (v) v.n++; else vocab.set(t.p, { display: t.w.toLowerCase().replace(/[()]/g, ""), n: 1 });
    }
  }
  return { docs, eras, vocab, builtAt: now };
}

// ───────────── scoring ─────────────
const EXACT = 60, EXACT_PLAIN = 64, TOKEN_PREFIX = 50, SUBSTRING = 30, TYPO = 15;

function tokenScore(q: Tok, f: Field): number {
  let best = 0;
  for (const t of f.toks) {
    let sc = 0;
    if (q.p === t.p) sc = EXACT_PLAIN;
    else if (q.s && q.s === t.s) sc = EXACT;
    // Skeleton prefix only when the skeleton still says something about the typed word: "zzzzqqq" collapses to "sk" and must not
    // match "Society".
    else if (t.p.startsWith(q.p) || (q.s.length >= 2 && q.s.length * 2 >= q.p.length && t.s.startsWith(q.s))) sc = TOKEN_PREFIX;
    else if ((q.p.length >= 3 && t.p.includes(q.p)) || (q.s.length >= 3 && t.s.includes(q.s))) sc = SUBSTRING;
    else if (f.w >= W.alt && ((q.p.length >= 5 && editDistance(q.p, t.p, 1) <= 1) || (q.s.length >= 5 && t.s.length >= 4 && editDistance(q.s, t.s, 1) <= 1))) sc = TYPO;
    if (sc > best) { best = sc; if (sc === EXACT_PLAIN) break; }
  }
  return best;
}

function scoreDoc(d: Doc, qt: Tok[], qFullS: string): number {
  let total = 0;
  for (const q of qt) {
    let best = 0;
    for (const f of d.fields) {
      const s = tokenScore(q, f) * f.w;
      if (s > best) best = s;
    }
    if (!best) return 0;
    total += best;
  }
  const score = total / qt.length;
  let bonus = 0;
  for (const f of d.fields) {
    if (f.fullS === qFullS) bonus = Math.max(bonus, 40 * f.w);
    else if (f.fullS.startsWith(qFullS)) bonus = Math.max(bonus, 20 * f.w);
  }
  return score + bonus;
}

export type Filters = { kind?: SearchKind | "all"; eraSlugs?: string[]; length?: "short" | "medium" | "long" };
const passes = (d: Doc, f: Filters) => {
  if (f.kind && f.kind !== "all" && d.kind !== f.kind) return false;
  if (f.eraSlugs?.length && !d.eras.some((e) => f.eraSlugs!.includes(e))) return false;
  if (f.length && d.kind === "article") {
    const m = d.minutes ?? 5;
    if (f.length === "short" ? !(m < 5) : f.length === "medium" ? !(m >= 5 && m <= 15) : !(m > 15)) return false;
  }
  return true;
};
const toResult = (d: Doc): SearchResult => ({ kind: d.kind, slug: d.slug, href: d.href, title: d.title, meta: d.meta, eraSlug: d.eraSlug, minutes: d.minutes, demo: d.demo });

export function searchIndex(ix: SearchIndex, query: string, f: Filters = {}, limit = 300): SearchResult[] {
  const qt = queryTokens(query);
  if (!qt.length) return [];
  const qFullS = qt.map((t) => t.s).join(" ");
  const scored: { d: Doc; s: number }[] = [];
  for (const d of ix.docs) {
    if (!passes(d, f)) continue;
    const s = scoreDoc(d, qt, qFullS);
    if (s > 0) scored.push({ d, s });
  }
  scored.sort((a, b) => b.s - a.s || KIND_RANK[a.d.kind] - KIND_RANK[b.d.kind] || a.d.title.en.localeCompare(b.d.title.en));
  const perKind: Record<string, number> = {};
  const out: SearchResult[] = [];
  for (const { d } of scored) {
    perKind[d.kind] = (perKind[d.kind] ?? 0) + 1;
    if (perKind[d.kind] > 50) continue;
    out.push(toResult(d));
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Filters without a search word: every doc that passes them. Same order as the site's own lists: eras, articles and
 * topics in editorial order, events by year, the rest by name. A length filter alone lists articles only, because only
 * articles have a length.
 */
export function browseIndex(ix: SearchIndex, f: Filters = {}): SearchResult[] {
  const all = !f.kind || f.kind === "all";
  const eraOrder = new Map(ix.docs.filter((d) => d.kind === "era").map((d) => [d.slug, d.order ?? 0]));
  const era = (d: Doc) => (d.kind === "article" || d.kind === "topic" ? eraOrder.get(d.eraSlug ?? "") ?? 0 : 0);
  const year = (d: Doc) => (d.kind === "event" ? d.yearGreg ?? (d.yearHijri != null ? d.yearHijri * 0.97 + 622 : Infinity) : 0);
  const cmp = (a: number, b: number) => (a === b ? 0 : a - b); // Infinity - Infinity would be NaN
  return ix.docs
    .filter((d) => passes(d, f) && !(all && f.length && d.kind !== "article"))
    .sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || era(a) - era(b) || (a.order ?? 0) - (b.order ?? 0) || cmp(year(a), year(b)) || a.title.en.localeCompare(b.title.en))
    .map(toResult);
}

/**
 * The one page a query names outright, for the home search box's "go straight there": a doc whose title or alternative
 * name equals the whole query (same phonetic form; the looser skeleton form only for queries of 4+ letters, so
 * "Jeddah" / "Jiddah" match but a short word does not jump on a near-miss). Undefined when no doc or more than one doc
 * matches (then the results page lets the reader choose).
 */
export function directMatch(ix: SearchIndex, query: string): SearchResult | undefined {
  const hits = directMatches(ix, query);
  return hits.length === 1 ? hits[0] : undefined;
}

/** Every doc whose title or alternative name equals the whole query (the rule above), best kind first. */
export function directMatches(ix: SearchIndex, query: string): SearchResult[] {
  const qt = queryTokens(query);
  if (!qt.length) return [];
  const qP = qt.map((t) => t.p).join(" ");
  const qS = qt.map((t) => t.s).join(" ");
  const loose = query.replace(/\s+/g, "").length >= 4;
  const hits = ix.docs.filter((d) => d.fields.some((f) => f.w >= W.alt && (f.fullP === qP || (loose && f.fullS === qS))));
  return hits.sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.title.en.localeCompare(b.title.en)).map(toResult);
}

/** "Did you mean": replace unknown query words by the closest indexed name word; only returned if it produces results. */
const script = (w: string) => (/[ഀ-ൿ]/.test(w) ? 1 : /[؀-ۿ]/.test(w) ? 2 : 0);
export function didYouMean(ix: SearchIndex, query: string, f: Filters = {}): string | undefined {
  const words = query.trim().split(/\s+/);
  let changed = false;
  const fixed = words.map((w) => {
    const [t] = tokenize(w);
    if (!t || t.p.length < 4 || ix.vocab.has(t.p)) return w;
    const max = t.p.length >= 7 ? 2 : 1;
    let best: { d: number; n: number; display: string } | undefined;
    for (const [p, v] of ix.vocab) {
      if (script(v.display) !== script(w)) continue;
      const dist = editDistance(t.p, p, max);
      if (dist > max) continue;
      if (!best || dist < best.d || (dist === best.d && v.n > best.n)) best = { d: dist, n: v.n, display: v.display };
    }
    if (!best) return w;
    changed = true;
    return best.display;
  });
  if (!changed) return undefined;
  const s = fixed.join(" ");
  return searchIndex(ix, s, f, 1).length ? s : undefined;
}

// ───────────── year search (FR-108) ─────────────
const inRange = (v: number | null | undefined, a: number, b: number) => v != null && v >= a && v <= b;

export function searchYear(ix: SearchIndex, y: YearQuery, f: Filters = {}): SearchResult[] {
  const other = convertRange(y.from, y.to, y.unit);
  const [aMain, bMain] = [y.from, y.to];
  const yMain = (d: Doc) => (y.unit === "AH" ? d.yearHijri : d.yearGreg);
  const yOther = (d: Doc) => (y.unit === "AH" ? d.yearGreg : d.yearHijri);
  const events = ix.docs.filter((d) => d.kind === "event" && passes(d, f) && (yMain(d) != null ? inRange(yMain(d), aMain, bMain) : inRange(yOther(d), other.from, other.to)));
  events.sort((a, b) => (yMain(a) ?? yOther(a) ?? 0) - (yMain(b) ?? yOther(b) ?? 0));
  const eventSlugs = new Set(events.map((e) => e.slug));
  const overlaps = (slug?: string) => {
    const r = slug ? ix.eras.get(slug) : undefined;
    if (!r) return false;
    const [s, e] = y.unit === "AH" ? [r.startHijri, r.endHijri] : [r.startGreg, r.endGreg];
    if (s != null) return s <= bMain && (e ?? s) >= aMain;
    const [s2, e2] = y.unit === "AH" ? [r.startGreg, r.endGreg] : [r.startHijri, r.endHijri];
    return s2 != null && s2 <= other.to && (e2 ?? s2) >= other.from;
  };
  const arts = ix.docs.filter((d) => d.kind === "article" && passes(d, f));
  const linked = arts.filter((a) => a.eventSlugs?.some((s) => eventSlugs.has(s)));
  const linkedSet = new Set(linked.map((a) => a.slug));
  const era = arts.filter((a) => !linkedSet.has(a.slug) && overlaps(a.eraSlug));
  const wantEvents = !f.kind || f.kind === "all" || f.kind === "event";
  const wantArticles = !f.kind || f.kind === "all" || f.kind === "article";
  return [...(wantEvents ? events : []), ...(wantArticles ? [...linked, ...era] : [])].slice(0, 200).map(toResult);
}
