// Conversions between DB rows and form values (all inputs are strings / booleans / arrays). Client-safe.
import type { FieldDef } from "./types";

export type FormValues = Record<string, unknown>;

export function emptyValues(fields: FieldDef[]): FormValues {
  const v: FormValues = {};
  for (const f of fields) {
    if (f.type === "boolean") v[f.name] = f.default === true;
    else if (f.type === "multiselect" || f.type === "tags" || f.type === "relations") v[f.name] = [];
    else v[f.name] = typeof f.default === "string" ? f.default : "";
  }
  return v;
}

export function toFormValue(f: FieldDef, raw: unknown): unknown {
  if (raw == null) return f.type === "boolean" ? false : f.type === "multiselect" || f.type === "tags" || f.type === "relations" ? [] : "";
  if (f.type === "datetime") return raw instanceof Date ? raw.toISOString().slice(0, 16) : String(raw);
  if (f.type === "json-latlng") return JSON.stringify(raw);
  if (f.type === "number") return String(raw);
  return raw;
}
