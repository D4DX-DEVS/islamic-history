// Config types for the generic CMS CRUD engine (FR-82). Client-safe: no Prisma runtime, no Next imports.
import type { Capability } from "@/lib/rbac";

export type Opt = { value: string; label: string };

export type FieldType =
  | "text" | "textarea" | "number" | "boolean" | "select" | "enum" | "slug" | "multiselect"
  | "url" | "datetime" | "tags" | "json-latlng" | "relations";

/** Where select / multiselect options come from (another table). */
export type OptionSource = { model: string; label: string };
/** A join table that stores a multiselect (e.g. EventPerson). `orderKey` makes the list ordered. */
export type JoinDef = { model: string; ownKey: string; otherKey: string; orderKey?: string };

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  lang?: "ml" | "en" | "ar"; // drives font + direction
  row?: string; // consecutive fields with the same row render side by side (bilingual pairs)
  min?: number;
  max?: number;
  float?: boolean; // number: allow decimals
  maxLen?: number;
  options?: Opt[]; // enum / static select
  source?: OptionSource; // select / multiselect from a table
  join?: JoinDef;
  virtual?: boolean; // not a column of the model (join tables, hook-managed values)
  from?: string[]; // slug: fields to derive from (first non-empty slug-able value)
  default?: string | boolean; // initial value on the New form
  allowPath?: boolean; // url: also accept an internal path like /articles/x
  excludeSelf?: boolean; // multiselect of the same model: never contains the row itself
  rows?: number; // textarea: visible rows (long book text)
}

export type ColumnDef = { name: string; label: string; kind?: "text" | "bool" | "date" | "enum"; rel?: string; sortable?: boolean };
export type Blocker = { label: string; model: string; where: (id: string) => object };

export interface EntityDef {
  key: string; // route key, /admin/<key>
  model: string; // Prisma delegate name
  audit: string; // audit prefix, e.g. "person" -> person.create
  label: string; // singular
  plural: string;
  cap: Capability; // capability to write
  viewCap?: Capability; // capability to view (default: any CMS role)
  labelField: string;
  columns: ColumnDef[];
  search: string[];
  sort: { field: string; dir: "asc" | "desc" };
  filters?: string[]; // field names usable as list filters (enum / boolean / select)
  fields: FieldDef[];
  blockers: Blocker[];
  hasSlug?: boolean;
  notice?: { tone: "info" | "warn"; text: string };
  /** Cross-field rules; returns { fieldName: message }. Format checks only. */
  validate?: (d: Record<string, unknown>) => Record<string, string | undefined>;
}

export type FieldErrors = Record<string, string>;

/**
 * Only the plain-data parts of an entity definition, for the EntityForm Client Component. The full EntityDef also holds
 * server-only functions (`blockers[].where`, `validate`) that React cannot send to the browser; passing the whole
 * definition made the New/Edit entity pages fail to render.
 */
export type EntityFormDef = Pick<EntityDef, "key" | "label" | "fields">;
export const toFormDef = (d: EntityDef): EntityFormDef => ({ key: d.key, label: d.label, fields: d.fields });
