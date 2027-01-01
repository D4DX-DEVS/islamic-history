import type { SearchKind, SearchResult } from "@/lib/content/types";

export const KIND_ORDER: SearchKind[] = ["era", "article", "person", "event", "place", "topic", "glossary", "quiz"];
const LENGTHS = ["short", "medium", "long"] as const;
export type Length = (typeof LENGTHS)[number];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

/** Parse and sanitise /search query params; unknown values are dropped. */
export function parseSearchParams(sp: Record<string, string | string[] | undefined>, eraSlugs: string[]) {
  const q = first(sp.q).trim().slice(0, 200);
  const k = first(sp.kind);
  const kind = (KIND_ORDER as string[]).includes(k) ? (k as SearchKind) : ("all" as const);
  const eras = many(sp.era).filter((e) => eraSlugs.includes(e));
  const l = first(sp.len);
  const length = (LENGTHS as readonly string[]).includes(l) ? (l as Length) : undefined;
  // Filters used without a search word (the form always sends "kind", so "All" + Filter counts too; plain /search does not).
  const browse = !q && (kind !== "all" || k === "all" || eras.length > 0 || !!length);
  return { q, kind, eras, length, browse };
}

/** Group results by kind in a stable display order; empty groups are omitted. */
export function groupResults(results: SearchResult[]): { kind: SearchKind; items: SearchResult[] }[] {
  return KIND_ORDER.map((kind) => ({ kind, items: results.filter((r) => r.kind === kind) })).filter((g) => g.items.length > 0);
}
