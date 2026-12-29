// Cross-links from a book or chapter to existing records. Client-safe: no Prisma runtime.
// Links are stored as id lists on Book / BookChapter (eraIds, articleIds, ...), in the order the admin chose.

export const LINK_KINDS = ["era", "article", "place", "event", "timeline", "map", "person", "dynasty"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export const LINK_FIELD = {
  era: "eraIds", article: "articleIds", place: "placeIds", event: "eventIds", timeline: "timelineIds", map: "mapIds", person: "personIds", dynasty: "dynastyIds",
} as const satisfies Record<LinkKind, string>;
export type LinkField = (typeof LINK_FIELD)[LinkKind];

/** Prisma delegate that owns the linked ids of each kind. */
export const LINK_MODEL = {
  era: "era", article: "article", place: "place", event: "event", timeline: "timelineItem", map: "historicalMap", person: "person", dynasty: "dynasty",
} as const satisfies Record<LinkKind, string>;

export type LinkIds = Record<LinkField, string[]>;

export const emptyLinks = (): LinkIds => ({ eraIds: [], articleIds: [], placeIds: [], eventIds: [], timelineIds: [], mapIds: [], personIds: [], dynastyIds: [] });

/** Picks the link lists off a Book / BookChapter row (missing lists on older documents read as empty). */
export function pickLinks(row: Partial<Record<LinkField, string[] | null>>): LinkIds {
  const out = emptyLinks();
  for (const k of LINK_KINDS) out[LINK_FIELD[k]] = [...(row[LINK_FIELD[k]] ?? [])];
  return out;
}
