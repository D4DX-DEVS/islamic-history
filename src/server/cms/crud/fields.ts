import type { FieldDef, Opt } from "./types";

export const text = (name: string, label: string, o: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "text", ...o });
export const area = (name: string, label: string, o: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "textarea", maxLen: 20000, ...o });
export const num = (name: string, label: string, o: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "number", ...o });
export const bool = (name: string, label: string, o: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "boolean", default: false, ...o });
export const slug = (from: string[]): FieldDef => ({ name: "slug", label: "Slug (URL name)", type: "slug", from, hint: "Lowercase letters, digits and dashes. Leave empty to generate from the English name." });
export const sel = (name: string, label: string, model: string, labelField: string, o: Partial<FieldDef> = {}): FieldDef => ({ name, label, type: "select", source: { model, label: labelField }, ...o });
export const en = (name: string, label: string, values: readonly string[], o: Partial<FieldDef> = {}): FieldDef => ({
  name, label, type: "enum", default: values.includes("OTHER") ? "OTHER" : values[0], options: values.map((v): Opt => ({ value: v, label: v.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) })), ...o,
});

type PairOpts = { type?: "text" | "textarea"; reqMl?: boolean; reqEn?: boolean; ar?: boolean; reqAr?: boolean; maxLen?: number; hint?: string };
/** Bilingual (ml / en / optional ar) fields `${base}Ml`, `${base}En`, `${base}Ar`, rendered side by side. */
export function pair(base: string, label: string, o: PairOpts = {}): FieldDef[] {
  const type = o.type ?? "text";
  const mk = (lang: "ml" | "en" | "ar", suffix: string, required: boolean | undefined): FieldDef => ({
    name: base + suffix, label: `${label} (${lang === "ml" ? "Malayalam" : lang === "en" ? "English" : "Arabic"})`, type, lang, row: base, required,
    maxLen: o.maxLen ?? (type === "textarea" ? 20000 : 500), hint: lang === "ml" ? o.hint : undefined,
  });
  return [mk("ml", "Ml", o.reqMl), mk("en", "En", o.reqEn), ...(o.ar ? [mk("ar", "Ar", o.reqAr)] : [])];
}

/** Two numeric fields shown side by side (e.g. start / end year). */
export const range = (row: string, a: FieldDef, b: FieldDef): FieldDef[] => [{ ...a, row }, { ...b, row }];
