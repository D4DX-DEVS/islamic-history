// Rule-based Malayalam <-> Latin phonetic keys for search (FR-42/43). No external service.
// romanize(ml): Malayalam script -> Latin phonetics.  skeleton(latin): collapses Manglish / English / Arabic-transliteration variants.

const ML_VOWELS: Record<string, string> = { "അ": "a", "ആ": "aa", "ഇ": "i", "ഈ": "ii", "ഉ": "u", "ഊ": "uu", "ഋ": "ru", "എ": "e", "ഏ": "ee", "ഐ": "ai", "ഒ": "o", "ഓ": "oo", "ഔ": "au" };
const ML_SIGNS: Record<string, string> = { "ാ": "aa", "ി": "i", "ീ": "ii", "ു": "u", "ൂ": "uu", "ൃ": "ru", "െ": "e", "േ": "ee", "ൈ": "ai", "ൊ": "o", "ോ": "oo", "ൌ": "au", "ൗ": "au" };
const ML_CONS: Record<string, string> = {
  "ക": "k", "ഖ": "kh", "ഗ": "g", "ഘ": "gh", "ങ": "ng", "ച": "ch", "ഛ": "chh", "ജ": "j", "ഝ": "jh", "ഞ": "ny", "ട": "t", "ഠ": "th", "ഡ": "d", "ഢ": "dh", "ണ": "n",
  "ത": "t", "ഥ": "th", "ദ": "d", "ധ": "dh", "ന": "n", "പ": "p", "ഫ": "f", "ബ": "b", "ഭ": "bh", "മ": "m", "യ": "y", "ര": "r", "ല": "l", "വ": "v", "ശ": "sh", "ഷ": "sh",
  "സ": "s", "ഹ": "h", "ള": "l", "ഴ": "zh", "റ": "r", "ഩ": "n",
};
const ML_CHILLU: Record<string, string> = { "ൺ": "n", "ൻ": "n", "ർ": "r", "ൽ": "l", "ൾ": "l", "ൿ": "k" };

/** Malayalam script -> Latin phonetic string (letters, chillus, conjuncts via virama, vowel signs). Non-Malayalam characters pass through. */
export function romanize(ml: string): string {
  let out = "";
  let pending = ""; // inherent vowel of the last consonant
  for (const c of ml.normalize("NFC")) {
    if (ML_CONS[c]) { out += pending + ML_CONS[c]; pending = "a"; }
    else if (ML_SIGNS[c]) pending = ML_SIGNS[c];
    else if (c === "്" || c === "‍") pending = ""; // virama / ZWJ (old-style chillu)
    else {
      out += pending; pending = "";
      if (ML_VOWELS[c]) out += ML_VOWELS[c];
      else if (ML_CHILLU[c]) out += ML_CHILLU[c];
      else if (c === "ം") out += "m";
      else if (c === "ഃ") out += "h";
      else if (c !== "‌") out += c;
    }
  }
  return out + pending;
}

// ───────────── Arabic script ─────────────
const AR_RE = /[؀-ۿ]/;
export const hasArabic = (s: string) => AR_RE.test(s);
/** Strip diacritics / tatweel, normalise alef, ya, ta marbuta (and Persian kaf/ya). */
export function normalizeArabic(s: string): string {
  return s
    .replace(/[ً-ٰٟۖ-ۭـﷺﷻ]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ی/g, "ي").replace(/ئ/g, "ي").replace(/ؤ/g, "و").replace(/ة/g, "ه").replace(/ک/g, "ك")
    .replace(/[^ء-ي٠-٩\d]/g, "");
}
const AR_PARTICLES = new Set(["بن", "ابن", "بنت", "ال"]);

// ───────────── Latin ─────────────
const PARTICLES = new Set(["al", "el", "ul", "ibn", "ibnu", "ibnul", "ibnil", "ibni", "bin", "binu", "ben", "bn", "bint", "binti"]);
const HYPHEN_PARTICLES = new Set(["al", "el", "ul", "ar", "ash", "as", "at", "ad", "an", "az", "ath", "adh"]);
const HONORIFICS = new Set(["ra", "rah", "saw", "saws", "pbuh", "swt", "radiyallahu", "anhu", "anha"]);

/** Lower-case Latin letters/digits only: diacritics, apostrophes (ayn/hamza marks) and punctuation removed. Arabic-script characters are dropped. */
export function plainLatin(word: string): string {
  return romanize(word).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]/g, "");
}

/** Consonant skeleton of a Latin word: kh/q/k, th/dh/z/s, w/v, vowels, double letters, trailing h are conflated. Leading vowel kept as a class (a / i / u). */
export function skeleton(latin: string): string {
  let s = plainLatin(latin);
  if (!s) return "";
  s = s.replace(/tch|ch/g, "#").replace(/ph/g, "f").replace(/sh|th|dh|zh/g, "s").replace(/kh|ck|q|c/g, "k").replace(/gh/g, "g").replace(/x/g, "ks").replace(/z/g, "s").replace(/w/g, "v");
  let head = "";
  const first = s[0];
  if ("aeiou".includes(first)) { head = first === "a" ? "a" : first === "e" || first === "i" ? "i" : "u"; s = s.slice(1); }
  else if (first === "y" && s.length > 1) { head = "y"; s = s.slice(1); }
  s = s.replace(/[aeiouy]/g, "").replace(/(.)\1+/g, "$1");
  if (s.length > 1 && s.endsWith("h")) s = s.slice(0, -1);
  return (head + s).replace(/(.)\1+/g, "$1");
}

export type Tok = { w: string; p: string; s: string };

function stripHonorifics(t: string): string {
  return t
    .replace(/[‎‏ﷺﷻؐ-ؚ]/g, " ")
    .replace(/[(（]\s*([^()（）]{0,9}?)\s*[)）]/g, (m, inner: string) => (/\s/.test(inner.trim()) || /^\d+$/.test(inner.trim()) ? m : " "));
}

/** Split text into search tokens. Honorific groups ((റ), (RA), ﷺ) and particles (bin/ibn/al-) are dropped unless `keepAll`. */
export function tokenize(text: string, keepAll = false): Tok[] {
  const out: Tok[] = [];
  for (const word of stripHonorifics(text).split(/[\s,;:!?"“”/\\[\]{}|·•]+/)) {
    if (!word) continue;
    let parts = word.split(/[-‐‑–—_.]+/).filter(Boolean);
    if (!keepAll && parts.length > 1 && HYPHEN_PARTICLES.has(plainLatin(parts[0]))) parts = parts.slice(1);
    for (const part of parts) {
      if (hasArabic(part)) {
        let a = normalizeArabic(part);
        if (!keepAll && AR_PARTICLES.has(a)) continue;
        if (a.length > 3 && a.startsWith("ال")) a = a.slice(2);
        if (a) out.push({ w: part, p: a, s: a });
        continue;
      }
      const p = plainLatin(part);
      if (!p) continue;
      if (!keepAll && (PARTICLES.has(p) || HONORIFICS.has(p))) continue;
      out.push({ w: part, p, s: skeleton(p) });
    }
  }
  return out;
}

/** Tokens for a query; falls back to keeping particles if everything was a particle (e.g. the query "ibn"). */
export function queryTokens(q: string): Tok[] {
  const t = tokenize(q);
  return t.length ? t : tokenize(q, true);
}

/** Optimal-string-alignment distance (insert/delete/substitute/transpose), early exit above `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}
