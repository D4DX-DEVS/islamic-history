// Slug helpers. Malayalam / Arabic text has no safe ASCII transliteration here, so slugify() keeps only Latin letters and digits;
// callers fall back to the English name, then to a generated id (never an empty or non-ASCII slug).
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(input: string | null | undefined): string {
  return (input ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip Latin diacritics (Ḥ -> H); Malayalam/Arabic marks are dropped with their letters below
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

/** First slug-able candidate (e.g. English name), else `${fallback}-${random}`. */
export function slugFromCandidates(candidates: Array<string | null | undefined>, fallback: string): string {
  for (const c of candidates) {
    const s = slugify(c);
    if (s) return s;
  }
  return `${fallback}-${Math.random().toString(36).slice(2, 8)}`;
}
