import type { EntityDef } from "./types";
import { bool, en, num, pair, range, sel, slug, text } from "./fields";

export const PERSON_CATEGORIES = ["PROPHET", "SAHABA", "AHL_BAYT", "CALIPH", "SCHOLAR", "RULER", "SCIENTIST", "KERALA_FIGURE", "OTHER"] as const;
export const EVENT_TYPES = ["BATTLE", "TREATY", "CONQUEST", "FOUNDING", "MIGRATION", "SCHOLARLY", "RELIGIOUS", "OTHER"] as const;
export const RELATION_KINDS = ["FATHER", "MOTHER", "SPOUSE", "CHILD", "SIBLING", "OTHER"] as const;

const year = (name: string, label: string) => num(name, label, { min: -5000, max: 3000 });
const order = () => num("sortOrder", "Order", { min: 0, max: 100000, required: true, default: "0" });

export const eras: EntityDef = {
  key: "eras", model: "era", audit: "era", label: "Era", plural: "Eras", cap: "entity.edit", labelField: "nameEn", hasSlug: true,
  columns: [
    { name: "nameEn", label: "Name", sortable: true }, { name: "slug", label: "Slug", sortable: true },
    { name: "startHijri", label: "Start AH", sortable: true }, { name: "sortOrder", label: "Order", sortable: true },
    { name: "featured", label: "Featured", kind: "bool" }, { name: "published", label: "Published", kind: "bool" },
  ],
  search: ["slug", "nameMl", "nameEn"], sort: { field: "sortOrder", dir: "asc" }, filters: ["published", "featured"],
  fields: [
    slug(["nameEn"]), ...pair("name", "Name", { reqMl: true, reqEn: true }), ...pair("intro", "Introduction", { type: "textarea" }),
    ...range("hijri", year("startHijri", "Start (Hijri)"), year("endHijri", "End (Hijri)")),
    ...range("greg", year("startGreg", "Start (Gregorian)"), year("endGreg", "End (Gregorian)")),
    order(), bool("featured", "Featured on home"), bool("published", "Published", { default: true }),
  ],
  blockers: [
    { label: "topics", model: "topic", where: (id) => ({ eraId: id }) }, { label: "articles", model: "article", where: (id) => ({ eraId: id }) },
    { label: "events", model: "event", where: (id) => ({ eraId: id }) }, { label: "dynasties", model: "dynasty", where: (id) => ({ eraId: id }) },
    { label: "maps", model: "historicalMap", where: (id) => ({ eraId: id }) }, { label: "timeline items", model: "timelineItem", where: (id) => ({ eraId: id }) },
  ],
  validate: (d) => (typeof d.startHijri === "number" && typeof d.endHijri === "number" && d.endHijri < d.startHijri ? { endHijri: "End must not be before start" } : {}),
};

export const topics: EntityDef = {
  key: "topics", model: "topic", audit: "topic", label: "Topic", plural: "Topics", cap: "entity.edit", labelField: "nameEn", hasSlug: true,
  columns: [{ name: "nameEn", label: "Name", sortable: true }, { name: "slug", label: "Slug", sortable: true }, { name: "era", label: "Era", rel: "era.nameEn" }, { name: "sortOrder", label: "Order", sortable: true }],
  search: ["slug", "nameMl", "nameEn"], sort: { field: "sortOrder", dir: "asc" }, filters: ["eraId"],
  fields: [slug(["nameEn"]), sel("eraId", "Era", "era", "nameEn", { required: true }), ...pair("name", "Name", { reqMl: true, reqEn: true }), order()],
  blockers: [{ label: "articles", model: "article", where: (id) => ({ topicId: id }) }],
};

export const people: EntityDef = {
  key: "people", model: "person", audit: "person", label: "Person", plural: "People", cap: "entity.edit", labelField: "nameEn", hasSlug: true,
  columns: [
    { name: "nameEn", label: "Name", sortable: true }, { name: "nameMl", label: "Malayalam", sortable: true }, { name: "category", label: "Category", kind: "enum", sortable: true },
    { name: "deathHijri", label: "Died AH", sortable: true }, { name: "published", label: "Published", kind: "bool" },
  ],
  search: ["slug", "nameMl", "nameEn", "nameAr", "kunya", "alternateNames"], sort: { field: "nameEn", dir: "asc" }, filters: ["category", "published"],
  fields: [
    slug(["nameEn"]), ...pair("name", "Name", { reqMl: true, reqEn: true, ar: true }),
    { name: "alternateNames", label: "Alternate spellings (for search)", type: "tags", hint: "Press Enter after each variant, e.g. Abu Bakr / Abubakar." },
    text("kunya", "Kunya", { maxLen: 200 }), ...pair("title", "Title"), ...pair("role", "Role"),
    en("category", "Category", PERSON_CATEGORIES, { required: true }),
    ...range("birth", year("birthHijri", "Born (AH)"), year("birthGreg", "Born (CE)")), ...range("death", year("deathHijri", "Died (AH)"), year("deathGreg", "Died (CE)")),
    sel("birthPlaceId", "Birth place", "place", "nameEn"), ...pair("bio", "Biography", { type: "textarea" }), bool("published", "Published", { default: true }),
    { name: "teacherIds", label: "Teachers", type: "multiselect", virtual: true, excludeSelf: true, source: { model: "person", label: "nameEn" }, join: { model: "personTeacher", ownKey: "studentId", otherKey: "teacherId" } },
    { name: "studentIds", label: "Students", type: "multiselect", virtual: true, excludeSelf: true, source: { model: "person", label: "nameEn" }, join: { model: "personTeacher", ownKey: "teacherId", otherKey: "studentId" } },
    { name: "relations", label: "Family & other relations", type: "relations", virtual: true, source: { model: "person", label: "nameEn" } },
  ],
  blockers: [
    { label: "articles", model: "articlePerson", where: (id) => ({ personId: id }) }, { label: "events", model: "eventPerson", where: (id) => ({ personId: id }) },
    { label: "dynasty ruler lists", model: "dynastyRuler", where: (id) => ({ personId: id }) }, { label: "relations from other people", model: "personRelation", where: (id) => ({ toId: id }) },
    { label: "reference links", model: "referenceLink", where: (id) => ({ personId: id }) }, { label: "bookmarks", model: "bookmark", where: (id) => ({ personId: id }) },
  ],
};

const month = (name: string, label: string, max: number) => num(name, label, { min: 1, max });
export const events: EntityDef = {
  key: "events", model: "event", audit: "event", label: "Event", plural: "Events", cap: "entity.edit", labelField: "nameEn", hasSlug: true,
  columns: [
    { name: "nameEn", label: "Name", sortable: true }, { name: "type", label: "Type", kind: "enum", sortable: true }, { name: "era", label: "Era", rel: "era.nameEn" },
    { name: "yearHijri", label: "Year AH", sortable: true }, { name: "published", label: "Published", kind: "bool" },
  ],
  search: ["slug", "nameMl", "nameEn", "region"], sort: { field: "yearHijri", dir: "asc" }, filters: ["type", "eraId", "published"],
  fields: [
    slug(["nameEn"]), ...pair("name", "Name", { reqMl: true, reqEn: true }), en("type", "Type", EVENT_TYPES, { required: true }),
    sel("eraId", "Era", "era", "nameEn"), text("region", "Region", { maxLen: 200 }), sel("placeId", "Place", "place", "nameEn"),
    ...range("year", year("yearHijri", "Year (Hijri)"), year("yearGreg", "Year (Gregorian)")),
    ...range("hijriDate", month("hijriMonth", "Hijri month (1-12)", 12), month("hijriDay", "Hijri day (1-30)", 30)),
    ...range("gregDate", month("gregMonth", "Gregorian month (1-12)", 12), month("gregDay", "Gregorian day (1-31)", 31)),
    ...pair("description", "Description", { type: "textarea" }), ...pair("causes", "Causes", { type: "textarea" }),
    ...pair("outcome", "Outcome", { type: "textarea" }), ...pair("significance", "Significance", { type: "textarea" }),
    { name: "peopleIds", label: "People involved", type: "multiselect", virtual: true, source: { model: "person", label: "nameEn" }, join: { model: "eventPerson", ownKey: "eventId", otherKey: "personId" } },
    bool("inTimeline", "Show on the timeline", { virtual: true, hint: "Creates / removes the linked timeline item. Needs an era." }), bool("published", "Published", { default: true }),
  ],
  blockers: [
    { label: "articles", model: "articleEvent", where: (id) => ({ eventId: id }) }, { label: "map markers", model: "mapMarker", where: (id) => ({ eventId: id }) },
    { label: "reference links", model: "referenceLink", where: (id) => ({ eventId: id }) }, { label: "bookmarks", model: "bookmark", where: (id) => ({ eventId: id }) },
  ],
  validate: (d) => ({
    ...(d.hijriDay != null && d.hijriMonth == null ? { hijriMonth: "Set the month too (needed for On this day)" } : {}),
    ...(d.inTimeline === true && !d.eraId ? { inTimeline: "Pick an era first: the timeline is grouped by era" } : {}),
  }),
};

export const places: EntityDef = {
  key: "places", model: "place", audit: "place", label: "Place", plural: "Places", cap: "entity.edit", labelField: "nameEn", hasSlug: true,
  columns: [{ name: "nameEn", label: "Name", sortable: true }, { name: "nameAr", label: "Arabic" }, { name: "region", label: "Region", sortable: true }, { name: "lat", label: "Lat" }, { name: "lng", label: "Lng" }, { name: "published", label: "Published", kind: "bool" }],
  search: ["slug", "nameMl", "nameEn", "nameAr", "region"], sort: { field: "nameEn", dir: "asc" }, filters: ["published"],
  fields: [
    slug(["nameEn"]), ...pair("name", "Name", { reqMl: true, reqEn: true, ar: true }), text("region", "Region", { maxLen: 200 }),
    ...range("coords", num("lat", "Latitude (-90 to 90)", { min: -90, max: 90, float: true }), num("lng", "Longitude (-180 to 180)", { min: -180, max: 180, float: true })),
    ...pair("description", "Description", { type: "textarea" }), ...pair("history", "History", { type: "textarea" }), bool("published", "Published", { default: true }),
  ],
  blockers: [
    { label: "events", model: "event", where: (id) => ({ placeId: id }) }, { label: "people born here", model: "person", where: (id) => ({ birthPlaceId: id }) },
    { label: "map markers", model: "mapMarker", where: (id) => ({ placeId: id }) }, { label: "articles", model: "articlePlace", where: (id) => ({ placeId: id }) },
    { label: "bookmarks", model: "bookmark", where: (id) => ({ placeId: id }) },
  ],
  validate: (d) => ((d.lat == null) !== (d.lng == null) ? { [d.lat == null ? "lat" : "lng"]: "Enter both latitude and longitude, or neither" } : {}),
};

export const dynasties: EntityDef = {
  key: "dynasties", model: "dynasty", audit: "dynasty", label: "Dynasty", plural: "Dynasties", cap: "entity.edit", labelField: "nameEn", hasSlug: true,
  columns: [{ name: "nameEn", label: "Name", sortable: true }, { name: "era", label: "Era", rel: "era.nameEn" }, { name: "startHijri", label: "Start AH", sortable: true }, { name: "endHijri", label: "End AH", sortable: true }, { name: "capital", label: "Capital" }],
  search: ["slug", "nameMl", "nameEn", "capital"], sort: { field: "startHijri", dir: "asc" }, filters: ["eraId"],
  fields: [
    slug(["nameEn"]), ...pair("name", "Name", { reqMl: true, reqEn: true }), sel("eraId", "Era", "era", "nameEn"),
    ...range("years", year("startHijri", "Start (Hijri)"), year("endHijri", "End (Hijri)")), text("capital", "Capital", { maxLen: 200 }), ...pair("description", "Description", { type: "textarea" }),
    { name: "rulerIds", label: "Rulers (in order)", type: "multiselect", virtual: true, source: { model: "person", label: "nameEn" }, join: { model: "dynastyRuler", ownKey: "dynastyId", otherKey: "personId", orderKey: "order" } },
  ],
  blockers: [{ label: "maps", model: "historicalMap", where: (id) => ({ dynastyId: id }) }],
};
