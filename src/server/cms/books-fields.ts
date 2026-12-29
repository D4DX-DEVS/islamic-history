// Field definitions for the book editors (introduction, chapter, sub-heading, footnote). Client-safe: used by the
// CMS forms for instant validation and by the server (parseInput) as the authoritative check.
import { area, bool, num, pair, range, slug, text } from "./crud/fields";
import type { EntityDef, FieldDef } from "./crud/types";

export const BOOK_TEXT_HINT =
  "Blank line = new paragraph. Start a line with > for a verse or quotation line, --- 2 for numbered part 2, ### for a boxed note title and | for its lines. **text** = bold. [^12] = footnote 12.";
const MAX_BODY = 200_000;

/** Years covered. `fallback` says what the website shows when they are empty. */
const year = (name: string, label: string, hint?: string): FieldDef => num(name, label, { min: -5000, max: 3000, ...(hint ? { hint } : {}) });
const yearFields = (hint: string): FieldDef[] => [
  ...range("hijri", year("startHijri", "Start (Hijri)", hint), year("endHijri", "End (Hijri)")),
  ...range("greg", year("startGreg", "Start (Gregorian)"), year("endGreg", "End (Gregorian)")),
];
/** Shared rule for every form that has the four year fields. */
export function checkYears(d: Record<string, unknown>): Record<string, string> {
  const bad = (a: unknown, b: unknown) => typeof a === "number" && typeof b === "number" && b < a;
  return {
    ...(bad(d.startHijri, d.endHijri) ? { endHijri: "End must not be before start" } : {}),
    ...(bad(d.startGreg, d.endGreg) ? { endGreg: "End must not be before start" } : {}),
  };
}

export const introFields: FieldDef[] = [
  ...pair("title", "Section title", { reqMl: true, hint: "Usually ആമുഖം." }),
  { ...area("body", "Introduction text", { maxLen: MAX_BODY, rows: 18, lang: "ml", hint: BOOK_TEXT_HINT }) },
  text("signature", "Signature (author name at the end)", { maxLen: 200, lang: "ml" }),
  bool("published", "Show the introduction on the website", { default: true, hint: "Visible on the website" }),
];

export const chapterFields: FieldDef[] = [
  num("number", "Chapter number", { required: true, min: 1, max: 999, hint: "Shown as അധ്യായം 1, 2, 3 … Each number can be used once per book." }),
  ...pair("name", "Chapter name", { reqMl: true }),
  ...yearFields("Shown with the chapter heading. Leave empty if the source gives no year."),
  { ...area("summary", "Chapter outline (from the contents list)", { maxLen: 4000, rows: 4, lang: "ml", hint: "Shown on the contents page and under the chapter heading." }) },
  { ...area("description", "Opening text (before the first sub-heading)", { maxLen: MAX_BODY, rows: 10, lang: "ml", hint: BOOK_TEXT_HINT }) },
  bool("published", "Show this chapter on the website", { default: true, hint: "Visible on the website" }),
];

export const subheadingFields: FieldDef[] = [
  ...pair("heading", "Sub-heading", { reqMl: true }),
  ...yearFields("Leave empty to show the chapter's years."),
  { ...area("body", "Sub-heading description", { maxLen: MAX_BODY, rows: 12, lang: "ml", hint: BOOK_TEXT_HINT }) },
];

export const footnoteFields: FieldDef[] = [
  num("number", "Footnote number", { required: true, min: 1, max: 99999, hint: "The text refers to it as [^number]." }),
  { ...area("text", "Footnote text", { required: true, maxLen: 4000, rows: 3, lang: "ml" }) },
];

/** Cross-links to existing records (multiselect of ids). Options come from linkOptions() in ./books. */
const link = (name: string, label: string, hint: string): FieldDef => ({ name, label, type: "multiselect", ...(hint ? { hint } : {}) });
export const linkFields: FieldDef[] = [
  link("eraIds", "Eras", "The period(s) this covers."),
  link("articleIds", "Articles", "Drafts can be linked; the website shows only published articles."),
  link("placeIds", "Places", ""),
  link("eventIds", "Historical events", ""),
  link("timelineIds", "Timeline entries", "An entry tied to an event opens that event; others open the era's timeline."),
  link("mapIds", "Maps", ""),
  link("personIds", "People", ""),
  link("dynastyIds", "Dynasties", ""),
];

/** The Book itself uses the generic CRUD engine (list / create / edit / delete). */
export const books: EntityDef = {
  key: "books", model: "book", audit: "book", label: "Book", plural: "Books", cap: "entity.edit", labelField: "titleMl", hasSlug: true,
  columns: [
    { name: "titleMl", label: "Title", sortable: true }, { name: "authorMl", label: "Author" }, { name: "slug", label: "Slug", sortable: true },
    { name: "sortOrder", label: "Order", sortable: true }, { name: "published", label: "Published", kind: "bool" },
  ],
  search: ["titleMl", "titleEn", "authorMl", "authorEn", "slug"], sort: { field: "sortOrder", dir: "asc" }, filters: ["published"],
  fields: [
    ...pair("title", "Title", { reqMl: true }), slug(["titleEn"]), ...pair("author", "Author"),
    ...pair("description", "Short description", { type: "textarea", maxLen: 4000 }),
    ...pair("periodName", "Period (കാലക്രമം) name", { maxLen: 500 }), ...yearFields("Years the whole book covers."),
    num("sortOrder", "Order in the books list", { min: 0, max: 9999, required: true, default: "0", hint: "Lower numbers come first." }),
    bool("published", "Published", { hint: "Visible on the website" }),
  ],
  blockers: [],
  validate: checkYears,
  notice: { tone: "info", text: "After saving, manage the book's Introduction (Aamukham) and its chapters, sub-headings and footnotes below the form. Deleting a book deletes its introduction and chapters too." },
};
