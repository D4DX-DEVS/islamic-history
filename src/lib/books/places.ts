// Every readable part of a book in reading order, for the reader's chapter list. 0 = introduction.
import type { ReaderPlace } from "@/components/books/reader-bar";
import { BS } from "@/i18n/strings-books";
import type { Locale } from "@/i18n/messages";
import { tr } from "@/lib/content/types";
import type { BookDetail } from "./repo";
import { volumeOf } from "./volumes";

export function readerPlaces(b: BookDetail, locale: Locale): ReaderPlace[] {
  return [
    ...(b.intro ? [{ number: 0, label: "", name: tr(b.intro.title, locale), href: `/books/${b.slug}/introduction` }] : []),
    ...b.chapters.map((c) => ({ number: c.number, label: BS[locale].chapter(c.number), name: tr(c.name, locale), href: `/books/${b.slug}/chapters/${c.number}` })),
  ];
}

/** "കാലക്രമം 1 · Title", or just the title for a book outside the series. */
export function bookLabel(slug: string, title: string, locale: Locale): string {
  const v = volumeOf(slug);
  return v ? `${BS[locale].volume(v)} · ${title}` : title;
}
