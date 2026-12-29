import type { EntityDef, FieldDef } from "./types";
import { EVENT_TYPES } from "./entities-a";
import { area, bool, en, num, pair, sel, slug, text } from "./fields";

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export const REFERENCE_KINDS = ["QURAN", "HADITH", "BOOK", "WEB"] as const;

/** FORMAT checks only. We never claim a reference is authentic; the editor must verify against the source. */
export function validateReference(d: Record<string, unknown>): Record<string, string> {
  const e: Record<string, string> = {};
  const number = str(d.number);
  if (d.kind === "QURAN") {
    const m = /^(\d{1,3}):(\d{1,3})$/.exec(number);
    if (!m || +m[1] < 1 || +m[1] > 114 || +m[2] < 1) e.number = "Use surah:ayah with digits only, surah 1-114 (for example 2:255)";
  } else if (d.kind === "HADITH") {
    if (!str(d.title)) e.title = "For hadith, enter the collection title (for example Sahih al-Bukhari)";
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(number)) e.number = "Enter the hadith number (digits, for example 1234)";
  } else if (d.kind === "WEB" && !str(d.url)) e.url = "A web reference needs a URL";
  else if (d.kind === "BOOK" && !str(d.title)) e.title = "Required";
  return e;
}

export const references: EntityDef = {
  key: "references", model: "reference", audit: "reference", label: "Reference", plural: "References & books", cap: "entity.edit", labelField: "title",
  columns: [{ name: "title", label: "Title", sortable: true }, { name: "kind", label: "Kind", kind: "enum", sortable: true }, { name: "author", label: "Author" }, { name: "number", label: "Number" }, { name: "disputed", label: "Disputed", kind: "bool" }],
  search: ["title", "author", "number"], sort: { field: "title", dir: "asc" }, filters: ["kind", "disputed"],
  notice: { tone: "info", text: "Only the format is checked (Quran: surah:ayah, Hadith: collection + number). Always verify the reference against the original source." },
  fields: [
    en("kind", "Kind", REFERENCE_KINDS, { required: true, default: "BOOK" }),
    text("title", "Title (Hadith: collection name)", { required: true, maxLen: 300 }), text("author", "Author", { maxLen: 300 }),
    text("number", "Number (Quran 2:255, Hadith 1234)", { maxLen: 50, hint: "Quran: surah:ayah. Hadith: number in the collection." }),
    text("volume", "Period (കാലക്രമം)", { maxLen: 50 }), text("page", "Page", { maxLen: 50 }),
    { name: "url", label: "URL", type: "url" }, area("note", "Note", { maxLen: 2000 }),
    bool("disputed", "Disputed or weak report", { hint: "Tick if scholars dispute this report or it is weak. The public site must label it clearly (FRD §9)." }),
  ],
  blockers: [{ label: "articles", model: "articleReference", where: (id) => ({ referenceId: id }) }, { label: "event/person links", model: "referenceLink", where: (id) => ({ referenceId: id }) }],
  validate: validateReference,
};

export const glossary: EntityDef = {
  key: "glossary", model: "glossaryTerm", audit: "glossary", label: "Glossary term", plural: "Glossary", cap: "entity.edit", labelField: "termEn", hasSlug: true,
  columns: [{ name: "termEn", label: "Term", sortable: true }, { name: "termMl", label: "Malayalam", sortable: true }, { name: "termAr", label: "Arabic" }, { name: "slug", label: "Slug" }],
  search: ["slug", "termMl", "termEn", "termAr"], sort: { field: "termEn", dir: "asc" },
  fields: [slug(["termEn"]), ...pair("term", "Term", { reqMl: true, reqEn: true, ar: true }), ...pair("short", "Short definition", { type: "textarea", reqMl: true, maxLen: 600 }), ...pair("full", "Full definition", { type: "textarea" })],
  blockers: [{ label: "articles", model: "articleGlossary", where: (id) => ({ termId: id }) }],
};

export const timeline: EntityDef = {
  key: "timeline", model: "timelineItem", audit: "timeline", label: "Timeline item", plural: "Timeline items", cap: "entity.edit", labelField: "titleEn",
  columns: [
    { name: "titleEn", label: "Title", sortable: true }, { name: "event", label: "Event", rel: "event.nameEn" }, { name: "era", label: "Era", rel: "era.nameEn" },
    { name: "yearHijri", label: "Year AH", sortable: true }, { name: "type", label: "Type", kind: "enum", sortable: true }, { name: "sortOrder", label: "Order", sortable: true },
  ],
  search: ["titleMl", "titleEn", "region"], sort: { field: "sortOrder", dir: "asc" }, filters: ["type", "eraId"],
  fields: [
    sel("eventId", "Linked event (optional)", "event", "nameEn", { hint: "Linked items show the event; standalone items need a title." }), sel("eraId", "Era", "era", "nameEn", { required: true }),
    ...pair("title", "Title"), num("yearHijri", "Year (Hijri)", { min: -5000, max: 3000 }), num("yearGreg", "Year (Gregorian)", { min: -5000, max: 3000 }),
    en("type", "Type", EVENT_TYPES, { required: true }), text("region", "Region", { maxLen: 200 }), num("sortOrder", "Order", { min: 0, max: 100000, required: true, default: "0" }),
  ],
  blockers: [],
  validate: (d) => (!d.eventId && !str(d.titleMl) && !str(d.titleEn) ? { titleMl: "Pick an event or enter a title" } : {}),
};

export const maps: EntityDef = {
  key: "maps", model: "historicalMap", audit: "map", label: "Map", plural: "Maps & markers", cap: "entity.edit", labelField: "nameEn", hasSlug: true,
  columns: [{ name: "nameEn", label: "Name", sortable: true }, { name: "era", label: "Era", rel: "era.nameEn" }, { name: "dynasty", label: "Dynasty", rel: "dynasty.nameEn" }, { name: "year", label: "Year AH", sortable: true }],
  search: ["slug", "nameMl", "nameEn"], sort: { field: "nameEn", dir: "asc" }, filters: ["eraId", "dynastyId"],
  notice: { tone: "info", text: "Markers and routes are edited below once the map is saved. Border GeoJSON is not editable here: only verified historical data may be loaded." },
  fields: [
    slug(["nameEn"]), ...pair("name", "Name", { reqMl: true, reqEn: true }), sel("eraId", "Era", "era", "nameEn"), sel("dynastyId", "Dynasty", "dynasty", "nameEn"),
    num("year", "Year (Hijri)", { min: -5000, max: 3000 }),
    num("centerLat", "Centre latitude", { min: -90, max: 90, float: true, required: true, default: "25", row: "center" }),
    num("centerLng", "Centre longitude", { min: -180, max: 180, float: true, required: true, default: "45", row: "center" }),
    num("zoom", "Zoom (1-18)", { min: 1, max: 18, required: true, default: "4" }),
  ],
  blockers: [{ label: "markers", model: "mapMarker", where: (id) => ({ mapId: id }) }, { label: "routes", model: "mapRoute", where: (id) => ({ mapId: id }) }],
};

export const markerFields: FieldDef[] = [
  ...pair("label", "Label", { reqMl: true }), num("lat", "Latitude", { min: -90, max: 90, float: true, required: true, row: "ll" }), num("lng", "Longitude", { min: -180, max: 180, float: true, required: true, row: "ll" }),
  sel("eventId", "Linked event", "event", "nameEn"), sel("placeId", "Linked place", "place", "nameEn"),
];
export const routeFields: FieldDef[] = [
  ...pair("name", "Route name", { reqMl: true }),
  en("kind", "Kind", ["hijra", "trade", "expansion"], { required: true, default: "hijra" }),
  { name: "path", label: "Path as JSON list of [lat,lng]", type: "json-latlng", required: true, hint: "Example: [[24.47,39.61],[21.42,39.83]]. At least 2 points." },
];

const NOT_SENT = "Delivery (push/email) is not connected yet. Saving only stores the notification: nothing is sent to anyone, and it is never marked as sent.";
export const notifications: EntityDef = {
  key: "notifications", model: "notification", audit: "notification", label: "Notification", plural: "Notifications", cap: "notification.send", viewCap: "notification.send", labelField: "titleEn",
  columns: [{ name: "titleMl", label: "Title", sortable: true }, { name: "kind", label: "Kind", kind: "enum" }, { name: "audience", label: "Audience", kind: "enum" }, { name: "scheduledAt", label: "Scheduled", kind: "date", sortable: true }, { name: "sentAt", label: "Sent", kind: "date" }],
  search: ["titleMl", "titleEn"], sort: { field: "createdAt", dir: "desc" }, filters: ["kind", "audience"],
  notice: { tone: "warn", text: NOT_SENT },
  fields: [
    ...pair("title", "Title", { reqMl: true, maxLen: 200 }), ...pair("body", "Message", { type: "textarea", reqMl: true, maxLen: 2000 }),
    { name: "audience", label: "Audience", type: "enum", required: true, default: "all", options: [{ value: "all", label: "Everyone" }, { value: "guests", label: "Guests only" }, { value: "signed_in", label: "Signed-in users" }] },
    { name: "kind", label: "Kind", type: "enum", required: true, default: "announcement", options: [{ value: "daily_story", label: "Daily story" }, { value: "on_this_day", label: "On this day" }, { value: "announcement", label: "Announcement" }, { value: "reminder", label: "Reminder" }] },
    { name: "scheduledAt", label: "Schedule for (UTC)", type: "datetime", hint: "Stored only. Nothing sends it yet." },
  ],
  blockers: [],
};

export const banners: EntityDef = {
  key: "banners", model: "banner", audit: "banner", label: "Banner", plural: "Home banners", cap: "notification.send", viewCap: "notification.send", labelField: "titleEn",
  columns: [{ name: "titleMl", label: "Title", sortable: true }, { name: "active", label: "Active", kind: "bool" }, { name: "startsAt", label: "Starts", kind: "date" }, { name: "endsAt", label: "Ends", kind: "date" }, { name: "sortOrder", label: "Order", sortable: true }],
  search: ["titleMl", "titleEn"], sort: { field: "sortOrder", dir: "asc" }, filters: ["active"],
  fields: [
    ...pair("title", "Title", { reqMl: true, maxLen: 200 }), ...pair("subtitle", "Subtitle", { maxLen: 300 }),
    { name: "linkUrl", label: "Link (https://... or /path)", type: "url", allowPath: true }, bool("active", "Active", { default: true }),
    { name: "startsAt", label: "Show from (UTC)", type: "datetime", row: "window" }, { name: "endsAt", label: "Show until (UTC)", type: "datetime", row: "window" },
    num("sortOrder", "Order", { min: 0, max: 100000, required: true, default: "0" }),
  ],
  blockers: [],
  validate: (d) => (d.startsAt instanceof Date && d.endsAt instanceof Date && d.endsAt <= d.startsAt ? { endsAt: "End must be after start" } : {}),
};
