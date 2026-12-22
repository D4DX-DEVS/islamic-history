// The history series is planned as four volumes. Each volume is an ordinary Book record, recognised by its slug, so no
// database field is needed: publishing a book in the CMS with one of these slugs fills its place on the site.
export const VOLUME_SLUGS = ["millat-e-islamiyah", "millat-e-islamiyah-2", "millat-e-islamiyah-3", "millat-e-islamiyah-4"] as const;

export type VolumeSlot<B> = { number: number; book: B | null };

/** Volume number (1-4) of a book, or null when the book is not part of the series. */
export function volumeOf(slug: string): number | null {
  const i = (VOLUME_SLUGS as readonly string[]).indexOf(slug);
  return i < 0 ? null : i + 1;
}

/** Always four slots in order (`book: null` = not published yet), plus the books that are not part of the series. */
export function splitVolumes<B extends { slug: string }>(books: B[]): { volumes: VolumeSlot<B>[]; others: B[] } {
  return {
    volumes: VOLUME_SLUGS.map((slug, i) => ({ number: i + 1, book: books.find((b) => b.slug === slug) ?? null })),
    others: books.filter((b) => volumeOf(b.slug) === null),
  };
}
