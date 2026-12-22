// The four volumes of the history series: cards for the home page, and a volume with its chapters for /books.
import Link from "next/link";
import { ArrowRight, BookOpenText, Clock3 } from "lucide-react";
import { BS } from "@/i18n/strings-books";
import type { Locale } from "@/i18n/messages";
import type { BookCard, BookDetail } from "@/lib/books/repo";
import type { VolumeSlot } from "@/lib/books/volumes";
import { tr } from "@/lib/content/types";
import { cn } from "@/lib/utils";

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";

/** Place of a volume that has no published book yet. Not a link: there is nothing to open. */
export function UpcomingVolume({ number, locale }: { number: number; locale: Locale }) {
  const s = BS[locale];
  return (
    <div className="flex h-full items-center gap-4 rounded-card border border-dashed border-cream-400 bg-cream-50/60 p-5">
      <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-2xl bg-cream-200 font-head text-xl font-bold text-brown-600">{number}</span>
      <span className="min-w-0">
        <span className="block font-head text-xl font-bold leading-snug text-brown">{s.volume(number)}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-brown-600"><Clock3 size={14} aria-hidden /> {s.comingSoon}</span>
      </span>
    </div>
  );
}

function PublishedVolume({ number, book, locale, wide }: { number: number; book: BookCard; locale: Locale; wide: boolean }) {
  const s = BS[locale];
  return (
    <Link href={`/books/${book.slug}`} className={cn("group relative flex h-full flex-wrap items-center gap-x-6 gap-y-4 overflow-hidden rounded-card bg-banner p-5 text-cream shadow-[0_12px_30px_rgba(58,34,20,.18)] sm:p-7", !wide && "content-between", focus)}>
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brown font-head text-2xl font-bold text-amber-soft ring-1 ring-amber-soft/40">{number}</span>
      <span className="min-w-0 flex-1 basis-56">
        <span className="block text-sm font-bold text-amber-soft">{s.volume(number)}</span>
        <span className="mt-0.5 block font-head text-2xl font-bold leading-snug sm:text-[28px]">{tr(book.title, locale)}</span>
        <span className="mt-1 block text-sm text-cream-100">
          {[book.author && `${s.by}: ${tr(book.author, locale)}`, book.hasIntro && s.intro, s.chapters(book.chapterCount)].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brown px-5 font-bold text-amber-soft transition-colors group-hover:bg-brown-900">
        {s.viewChapters} <ArrowRight size={18} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

/** Four volumes. While only one is published it takes the full width with the three coming ones in a row below it. */
export function VolumeShelf({ volumes, locale }: { volumes: VolumeSlot<BookCard>[]; locale: Locale }) {
  const single = volumes.filter((v) => v.book).length === 1;
  return (
    <ul className={cn("grid list-none grid-cols-1 gap-4 p-0", single ? "sm:grid-cols-3" : "md:grid-cols-2")}>
      {volumes.map((v) => (
        <li key={v.number} className={cn(single && v.book && "sm:col-span-3")}>
          {v.book ? <PublishedVolume number={v.number} book={v.book} locale={locale} wide={single} /> : <UpcomingVolume number={v.number} locale={locale} />}
        </li>
      ))}
    </ul>
  );
}

/** One published volume with every chapter as a direct link, in reading order. */
export function VolumePanel({ number, book, locale }: { number: number; book: BookDetail; locale: Locale }) {
  const s = BS[locale];
  const base = `/books/${book.slug}`;
  const items = [
    ...(book.intro ? [{ href: `${base}/introduction`, label: "", name: tr(book.intro.title, locale) }] : []),
    ...book.chapters.map((c) => ({ href: `${base}/chapters/${c.number}`, label: s.chapter(c.number), name: tr(c.name, locale) })),
  ];
  return (
    <section id={`volume-${number}`} aria-labelledby={`volume-${number}-title`} className="scroll-mt-6 overflow-hidden rounded-[24px] border border-cream-300 bg-cream-50 shadow-[0_4px_14px_rgba(58,34,20,.06)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cream-300 bg-cream-100 px-5 py-5 sm:px-7">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-bold text-brown-500">
            <span className="rounded-full bg-brown px-3 py-1 text-amber-soft">{s.volume(number)}</span>
            {s.chapters(book.chapterCount)}
          </p>
          <h2 id={`volume-${number}-title`} className="mt-2 font-head text-[color:var(--heading)] text-2xl font-bold leading-snug">
            <Link href={base} className={cn("rounded hover:underline", focus)}>{tr(book.title, locale)}</Link>
          </h2>
          {book.author && <p className="text-sm font-semibold text-brown-500">{s.by}: {tr(book.author, locale)}</p>}
          {book.description && <p className="mt-1 text-sm text-brown-600">{tr(book.description, locale)}</p>}
        </div>
        {items[0] && (
          <Link href={items[0].href} className={cn("inline-flex min-h-11 items-center gap-2 rounded-xl bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900", focus)}>
            <BookOpenText size={18} aria-hidden /> {s.startReading}
          </Link>
        )}
      </div>
      <ol className="m-0 grid list-none grid-cols-1 gap-3 p-4 sm:p-6 md:grid-cols-2">
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className={cn("flex h-full min-h-[72px] flex-col justify-center gap-0.5 rounded-xl border border-cream-300 bg-cream-50 px-4 py-3 transition hover:border-brown-500 hover:shadow-md", focus)}>
              {i.label && <span className="text-sm font-bold text-brown-500">{i.label}</span>}
              <span className="font-head text-lg font-bold leading-snug text-brown">{i.name}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
