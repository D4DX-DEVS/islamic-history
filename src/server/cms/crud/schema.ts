// Zod schemas built from the entity registry. Used by the server (authoritative) and the form (instant feedback).
import { z } from "zod";
import type { FieldDef, FieldErrors } from "./types";
import { SLUG_RE } from "./slug";

const blank = (v: unknown) => v == null || (typeof v === "string" && v.trim() === "");
const REQ = "Required";
const PATH_MSG = "Path must be a JSON list of [lat,lng] pairs (lat -90..90, lng -180..180), at least 2 points";
const RELATION_KINDS = ["FATHER", "MOTHER", "SPOUSE", "CHILD", "SIBLING", "OTHER"] as const;

const nullable = <T extends z.ZodType>(s: T) => z.preprocess((v) => (blank(v) ? null : v), s.nullable());
const dedupe = (a: string[]) => [...new Set(a)];

export function fieldSchema(f: FieldDef): z.ZodType {
  const maxLen = f.maxLen ?? 500;
  switch (f.type) {
    case "text": case "textarea": {
      const s = z.string({ error: REQ }).trim().max(maxLen, `At most ${maxLen} characters`);
      return f.required ? s.min(1, REQ) : nullable(s);
    }
    case "number": {
      let n = z.number({ error: (i) => (i.input == null ? REQ : "Enter a valid number") });
      if (!f.float) n = n.int("Whole number only");
      if (f.min != null) n = n.min(f.min, `Must be between ${f.min} and ${f.max ?? "..."}`);
      if (f.max != null) n = n.max(f.max, `Must be between ${f.min ?? "..."} and ${f.max}`);
      const pre = (v: unknown) => (blank(v) ? null : typeof v === "number" ? v : Number(String(v).trim()));
      return z.preprocess(pre, f.required ? n : n.nullable());
    }
    case "boolean": return z.preprocess((v) => v === true || v === "true" || v === "on", z.boolean());
    case "select": {
      const s = z.string({ error: REQ }).max(64);
      return f.required ? s.min(1, REQ) : nullable(s);
    }
    case "enum": {
      const vals = (f.options ?? []).map((o) => o.value) as [string, ...string[]];
      const s = z.enum(vals, { error: "Choose a value" });
      return f.required ? s : nullable(s);
    }
    case "slug":
      return z.preprocess((v) => (blank(v) ? undefined : v), z.string().trim().max(80).regex(SLUG_RE, "Lowercase letters, digits and single dashes only").optional());
    case "multiselect":
      return z.preprocess((v) => v ?? [], z.array(z.string().min(1).max(64)).max(500, "Too many items").transform(dedupe));
    case "url": {
      // No whitespace/control chars; a path may not start "//" or "/\" (browsers treat both as protocol-relative).
      const re = f.allowPath ? /^(https?:\/\/[^\s\u0000-\u001f\u007f]+|\/(?![\/\\])[^\s\u0000-\u001f\u007f]*)$/i : /^https?:\/\/[^\s\u0000-\u001f\u007f]+$/i;
      return nullable(z.string().trim().max(1000).regex(re, f.allowPath ? "Use https://... or a path starting with /" : "Use a full http(s):// address"));
    }
    case "datetime": {
      const pre = (v: unknown) => (blank(v) ? null : v instanceof Date ? v : new Date(String(v).length === 16 ? `${v}:00Z` : String(v)));
      return z.preprocess(pre, z.date({ error: "Enter a valid date and time" }).nullable());
    }
    case "tags":
      return z.preprocess(
        (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []),
        z.array(z.string().max(100, "Each item at most 100 characters")).max(50, "At most 50 items").transform(dedupe),
      );
    case "json-latlng": {
      const pair = z.tuple([z.number({ error: PATH_MSG }).min(-90, PATH_MSG).max(90, PATH_MSG), z.number({ error: PATH_MSG }).min(-180, PATH_MSG).max(180, PATH_MSG)], { error: PATH_MSG });
      const pre = (v: unknown) => { if (typeof v !== "string") return v; try { return JSON.parse(v); } catch { return null; } };
      return z.preprocess(pre, z.array(pair, { error: PATH_MSG }).min(2, PATH_MSG).max(5000, "Too many points"));
    }
    case "relations":
      return z.preprocess((v) => v ?? [], z.array(z.object({
        toId: z.string().min(1, "Choose a person").max(64), kind: z.enum(RELATION_KINDS, { error: "Choose a kind" }),
        noteMl: nullable(z.string().trim().max(500)), noteEn: nullable(z.string().trim().max(500)),
      })).max(200));
  }
}

export const buildSchema = (fields: FieldDef[]) => z.object(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f)])));

export type ParseResult = { ok: true; data: Record<string, unknown> } | { ok: false; fieldErrors: FieldErrors };

export function parseInput(fields: FieldDef[], input: unknown): ParseResult {
  const raw = { ...(input && typeof input === "object" ? (input as Record<string, unknown>) : {}) };
  for (const f of fields) if (raw[f.name] === undefined && f.default !== undefined) raw[f.name] = f.default; // omitted (not blank) -> default
  const r = buildSchema(fields).safeParse(raw);
  if (r.success) return { ok: true, data: r.data as Record<string, unknown> };
  const fieldErrors: FieldErrors = {};
  for (const i of r.error.issues) {
    const k = String(i.path[0] ?? "_");
    if (!(k in fieldErrors)) fieldErrors[k] = i.message;
  }
  return { ok: false, fieldErrors };
}
