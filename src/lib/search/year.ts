// FR-108: year / date-range search parsing. Ambiguity rule: a bare number >= 1000 is CE; otherwise AH. An explicit unit always wins.
export type YearUnit = "AH" | "CE";
export type YearQuery = { from: number; to: number; unit: YearUnit; inferred: boolean };

const DIGITS: Record<string, string> = {};
"൦൧൨൩൪൫൬൭൮൯".split("").forEach((c, i) => (DIGITS[c] = String(i)));
"٠١٢٣٤٥٦٧٨٩".split("").forEach((c, i) => (DIGITS[c] = String(i)));

const AH_RE = "(?:a\\.?\\s?h\\.?|hijri|hijra|ഹിജ്‌റ|ഹിജ്റ|ഹിജ്‌റി|ഹിജ്റി|ഹി\\.?|h)";
const CE_RE = "(?:c\\.?\\s?e\\.?|a\\.?\\s?d\\.?|ക്രി\\.?\\s?വ\\.?|ക്രിസ്താബ്ദം|ഇ\\.?\\s?സ\\.?)";
const UNIT = `(${AH_RE}|${CE_RE})`;
const SEP = "(?:to|until|till|-|–|—|മുതൽ)";
const TAIL = "(?:\\s*(?:വരെ|വർഷം))?";
const NUM = "(\\d{1,4})";
const rx = (s: string) => new RegExp(`^${s}$`, "iu");
const AH_ONLY = new RegExp(`^${AH_RE}$`, "iu");
const unitOf = (u?: string): YearUnit | undefined => (u ? (AH_ONLY.test(u.trim()) ? "AH" : "CE") : undefined);

const RANGE = rx(`(?:(?:year|in|from|between)\\s+)?${NUM}\\s*${UNIT}?\\s*${SEP}\\s*${NUM}\\s*${UNIT}?${TAIL}`);
const SINGLE = rx(`(?:(?:year|in|വർഷം)\\s+)?${NUM}\\s*${UNIT}?${TAIL}`);

/** Parse a whole-query year expression, or return null (then the query is treated as text). */
export function parseYearQuery(raw: string): YearQuery | null {
  const q = raw.trim().replace(/[൦-൯٠-٩]/g, (c) => DIGITS[c]).replace(/\s+/g, " ");
  if (!q || q.length > 60) return null;
  let a: number, b: number, u1: YearUnit | undefined, u2: YearUnit | undefined;
  let m = RANGE.exec(q);
  if (m) { a = +m[1]; u1 = unitOf(m[2]); b = +m[3]; u2 = unitOf(m[4]); }
  else {
    m = SINGLE.exec(q);
    if (!m) return null;
    a = b = +m[1]; u1 = unitOf(m[2]);
  }
  if (a > b) [a, b] = [b, a];
  const explicit = u2 ?? u1;
  const unit: YearUnit = explicit ?? (b >= 1000 ? "CE" : "AH");
  if (a < 1 || b > (unit === "AH" ? 1600 : 2200)) return null;
  return { from: a, to: b, unit, inferred: !explicit };
}

const K = 0.970224, OFFSET = 621.5774;
export const ahToCe = (ah: number) => Math.floor(ah * K + OFFSET);
export const ceToAh = (ce: number) => Math.ceil((ce - OFFSET) / K);

/** Convert a range to the other calendar, widened by a year (approximation; used only when a record lacks the queried calendar). */
export function convertRange(from: number, to: number, unit: YearUnit): { from: number; to: number } {
  return unit === "AH" ? { from: ahToCe(from), to: ahToCe(to) + 1 } : { from: ceToAh(from) - 1, to: ceToAh(to) };
}

export const yearLabel = (y: YearQuery) => (y.from === y.to ? `${y.from} ${y.unit}` : `${y.from} ${y.unit} – ${y.to} ${y.unit}`);
