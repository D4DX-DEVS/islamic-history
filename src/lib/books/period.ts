// Years and period (കാലക്രമം) label shown with every book, chapter and sub-heading. Client-safe.
import { BS } from "@/i18n/strings-books";
import type { Locale } from "@/i18n/messages";
import { volumeOf } from "./volumes";

export type Years = { startHijri?: number | null; endHijri?: number | null; startGreg?: number | null; endGreg?: number | null };
export const YEAR_FIELDS = ["startHijri", "endHijri", "startGreg", "endGreg"] as const;

export const hasYears = (y: Years | null | undefined): y is Years => !!y && YEAR_FIELDS.some((k) => y[k] != null);

/** Just the four year columns of a database row. */
export const pickYears = (r: Years): Years => ({ startHijri: r.startHijri, endHijri: r.endHijri, startGreg: r.startGreg, endGreg: r.endGreg });

const span = (a: number | null | undefined, b: number | null | undefined) => (a != null && b != null && a !== b ? `${a}–${b}` : a ?? b ?? null);

/** "ഹി. 11–40 / ക്രി. 632–660"; null when no year is known. */
export function yearsLabel(y: Years | null | undefined, locale: Locale): string | null {
  if (!hasYears(y)) return null;
  const s = BS[locale];
  const h = span(y.startHijri, y.endHijri), g = span(y.startGreg, y.endGreg);
  return [h != null && s.hijri(h), g != null && s.greg(g)].filter(Boolean).join(" / ");
}

/** "കാലക്രമം 1 · ഹി. 11–40 / ക്രി. 632–660". The first set of years that is known wins (own years, then the chapter's). */
export function periodLabel(slug: string, locale: Locale, ...years: (Years | null | undefined)[]): string | null {
  const v = volumeOf(slug);
  return [v && BS[locale].volume(v), yearsLabel(years.find(hasYears), locale)].filter(Boolean).join(" · ") || null;
}
