import type { Era } from "@/lib/content/types";

/** "11–40 ഹി" / "632 ക്രി" / null. Pure helper (unit tested). */
export function yearRange(a: number | undefined, b: number | undefined, unit: string): string | null {
  if (a == null && b == null) return null;
  if (a != null && b != null && a !== b) return `${a}–${b} ${unit}`;
  return `${a ?? b} ${unit}`;
}

export function eraDates(e: Pick<Era, "startHijri" | "endHijri" | "startGreg" | "endGreg">, hijriUnit: string, gregUnit: string) {
  return { hijri: yearRange(e.startHijri, e.endHijri, hijriUnit), greg: yearRange(e.startGreg, e.endGreg, gregUnit) };
}

/** First code point, used to group glossary terms. */
export const firstLetter = (s: string) => Array.from(s.trim())[0] ?? "#";

export function groupByLetter<T>(items: T[], term: (x: T) => string): { letter: string; items: T[] }[] {
  const out: { letter: string; items: T[] }[] = [];
  for (const it of items) {
    const l = firstLetter(term(it));
    const last = out[out.length - 1];
    if (last && last.letter === l) last.items.push(it);
    else out.push({ letter: l, items: [it] });
  }
  return out;
}
