// The four volumes of the history series: a shelf for the home page and equal cards for /books.
import Link from "next/link";
import { BookOpenText, Clock3 } from "lucide-react";
import { BS } from "@/i18n/strings-books";
import type { Locale } from "@/i18n/messages";
import type { BookCard } from "@/lib/books/repo";
import { yearsLabel } from "@/lib/books/period";
import type { VolumeSlot } from "@/lib/books/volumes";
import { tr } from "@/lib/content/types";
import { cn } from "@/lib/utils";

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";

/** Place of a volume that has no published book yet. Not a link: there is nothing to open. */
export function UpcomingVolume({ number, locale }: { number: number; locale: Locale }) {
  const s = BS[locale];
  return (
    <div className="flex h-full items-center gap-4 max-sm:flex-col max-sm:gap-1 max-sm:p-2 max-sm:text-center rounded-card border border-dashed border-cream-400 bg-cream-50/60 p-5">
      <span aria-hidden className="grid size-12 max-sm:size-7 max-sm:rounded-lg max-sm:text-[13px] shrink-0 place-items-center rounded-2xl bg-cream-200 font-head text-xl font-bold text-brown-600">{number}</span>
      <span className="min-w-0 max-sm:w-full">
        <span className="block font-head text-xl max-sm:truncate max-sm:text-[13.5px] font-bold leading-snug text-brown">{s.volume(number)}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-brown-600 max-sm:mt-0 max-sm:justify-center max-sm:gap-1 max-sm:whitespace-nowrap max-sm:text-[11px]"><Clock3 size={14} aria-hidden className="max-sm:size-3" /> {s.comingSoon}</span>
      </span>
    </div>
  );
}

function PublishedVolume({ number, book, locale, wide }: { number: number; book: BookCard; locale: Locale; wide: boolean }) {
  const s = BS[locale];
  const years = yearsLabel(book.years, locale);
  return (
    <Link href={`/books/${book.slug}`} className={cn("group relative flex h-full flex-wrap items-center gap-x-6 gap-y-4 overflow-hidden rounded-card bg-banner p-5 text-cream shadow-[0_12px_30px_rgba(58,34,20,.18)] max-sm:flex-nowrap max-sm:gap-2.5 max-sm:p-2.5 sm:p-7", !wide && "content-between", focus)}>
      <span aria-hidden className="grid size-14 max-sm:size-9 max-sm:rounded-[10px] max-sm:text-base shrink-0 place-items-center rounded-2xl bg-brown font-head text-2xl font-bold text-amber-soft ring-1 ring-amber-soft/40">{number}</span>
      <span className="min-w-0 flex-1 basis-56 max-sm:basis-0">
        <span className="sr-only">{s.volume(number)}</span>
        {years && <span className="block text-sm font-bold text-amber-soft max-sm:text-[11px]">{years}</span>}
        <span className="mt-0.5 block font-head text-2xl font-bold leading-snug max-sm:mt-0 max-sm:truncate max-sm:text-[15px] sm:text-[28px]">{tr(book.title, locale)}</span>
        <span className="mt-1 block text-sm text-cream-100 max-sm:mt-0 max-sm:truncate max-sm:text-[11px]">
          {[book.author && `${s.by}: ${tr(book.author, locale)}`, book.hasIntro && s.intro, s.chapters(book.chapterCount)].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span lang="en" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brown px-8 font-bold text-amber-soft transition-colors group-hover:bg-brown-900 max-sm:min-h-9 max-sm:shrink-0 max-sm:px-4 max-sm:text-[13px]">{s.read}</span>
    </Link>
  );
}

/** Four volumes. On phones a published volume is a slim full-width bar and the coming ones sit three in a row. While only one is published it takes the full width with the three coming ones in a row below it. */
export function VolumeShelf({ volumes, locale }: { volumes: VolumeSlot<BookCard>[]; locale: Locale }) {
  const single = volumes.filter((v) => v.book).length === 1;
  return (
    <ul className={cn("grid list-none grid-cols-3 gap-2 p-0 sm:gap-4", single ? "" : "sm:grid-cols-1 md:grid-cols-2")}>
      {volumes.map((v) => (
        <li key={v.number} className={cn(v.book && "max-sm:col-span-3", single && v.book && "sm:col-span-3")}>
          {v.book ? <PublishedVolume number={v.number} book={v.book} locale={locale} wide={single} /> : <UpcomingVolume number={v.number} locale={locale} />}
        </li>
      ))}
    </ul>
  );
}

const cardShape = "flex h-full flex-col rounded-[24px] border border-t-4 p-6 max-sm:p-5";
const cardTile = "grid size-14 shrink-0 place-items-center rounded-2xl font-head text-2xl font-bold max-sm:size-12";
const cardFooter = "mt-auto flex min-h-[61px] items-center gap-3 border-t pt-4";

/** One of the four equal cards on /books. A published volume opens its own page, where its introduction and chapters are; a
 *  volume still to come keeps its place but is not a link, because there is nothing to open. */
export function VolumeCard({ number, book, locale }: { number: number; book: BookCard | null; locale: Locale }) {
  const s = BS[locale];
  if (!book) {
    return (
      <div className={cn(cardShape, "border-cream-300 border-t-cream-400 bg-cream-50/70 max-sm:min-h-0 sm:min-h-[300px]")}>
        <div className="flex items-center gap-4 sm:flex-col sm:items-start">
          <span aria-hidden className={cn(cardTile, "bg-cream-200 text-brown-600")}>{number}</span>
          <h2 className="font-head text-xl font-bold leading-snug text-brown">{s.volume(number)}</h2>
        </div>
        <BookOpenText aria-hidden size={72} strokeWidth={1} className="m-auto text-cream-400 max-sm:hidden" />
        <p className={cn(cardFooter, "border-cream-300 text-sm font-semibold text-brown-600 max-sm:mt-4")}><Clock3 size={16} aria-hidden /> {s.comingSoon}</p>
      </div>
    );
  }
  const years = yearsLabel(book.years, locale);
  return (
    <Link
      href={`/books/${book.slug}`}
      className={cn(cardShape, "group border-cream-300 border-t-amber bg-cream-50 shadow-[0_4px_14px_rgba(58,34,20,.08)] transition duration-200 hover:border-amber hover:shadow-[0_14px_32px_rgba(58,34,20,.18)] motion-safe:hover:-translate-y-1 sm:min-h-[300px]", focus)}
    >
      <span className="flex items-center justify-between gap-3">
        <span aria-hidden className={cn(cardTile, "bg-gradient-to-br from-brown-500 to-brown-800 text-amber-soft shadow-[0_6px_14px_rgba(58,34,20,.25)]")}>{number}</span>
        <span className="rounded-full bg-cream-200 px-3 py-1 text-sm font-bold text-brown">{s.chapters(book.chapterCount)}</span>
      </span>
      <span className="sr-only">{s.volume(number)}</span>
      {years && <span className="mt-4 block text-sm font-bold text-brown-500">{years}</span>}
      <h2 className={cn("font-head text-[color:var(--heading)] text-xl font-bold leading-snug", years ? "mt-1" : "mt-4")}>{tr(book.title, locale)}</h2>
      {book.periodName && <span className="mt-2 block text-sm font-semibold leading-relaxed text-brown-600">{tr(book.periodName, locale)}</span>}
      {book.description && <span className="mt-1 block text-sm leading-relaxed text-brown-600">{tr(book.description, locale)}</span>}
      {book.author && <span className="mt-2 block text-sm font-semibold text-brown-500">{s.by}: {tr(book.author, locale)}</span>}
      <span aria-hidden className="h-5 shrink-0" />
      <span className={cn(cardFooter, "border-cream-300")}>
        <span lang="en" className="flex min-h-11 w-full items-center justify-center rounded-xl bg-brown px-5 font-bold text-amber-soft transition-colors group-hover:bg-brown-900">{s.read}</span>
      </span>
    </Link>
  );
}
