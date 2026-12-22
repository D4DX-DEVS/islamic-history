import type { Metadata } from "next";
import Link from "next/link";
import { BookOpenText } from "lucide-react";
import { UpcomingVolume, VolumePanel } from "@/components/books/volumes";
import { PageHero } from "@/components/site/page-hero";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";
import { BS } from "@/i18n/strings-books";
import { getBook, listBooks } from "@/lib/books/repo";
import { splitVolumes } from "@/lib/books/volumes";
import { tr } from "@/lib/content/types";
import { buildMetadata } from "@/lib/seo";
import { baseUrl } from "@/lib/seo-server";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getMessages();
  return buildMetadata({ title: BS[locale].books, description: BS[locale].booksSub, path: "/books", base: baseUrl(), locale });
}

export default async function BooksPage() {
  const { locale } = await getMessages();
  const s = BS[locale];
  const books = await listBooks();
  const { volumes, others } = splitVolumes(books);
  const published = (await Promise.all(volumes.filter((v) => v.book).map(async (v) => ({ number: v.number, book: await getBook(v.book!.slug) })))).flatMap((v) => (v.book ? [{ number: v.number, book: v.book }] : []));
  const upcoming = volumes.filter((v) => !v.book);
  return (
    <>
      <PageHero title={s.books} subtitle={s.booksSub} />
      {books.length === 0 && <div className="mt-8"><EmptyState title={s.booksEmpty} /></div>}
      {/* The series: each published volume with its chapters, then the volumes still to come. */}
      {published.length > 0 && (
        <div className="mt-8 space-y-6">
          {published.map((v) => <VolumePanel key={v.number} number={v.number} book={v.book} locale={locale} />)}
          {upcoming.length > 0 && (
            <ul className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-3">
              {upcoming.map((v) => <li key={v.number}><UpcomingVolume number={v.number} locale={locale} /></li>)}
            </ul>
          )}
        </div>
      )}
      {others.length > 0 && (
        <ul className="mt-8 grid list-none gap-5 p-0 md:grid-cols-2">
          {others.map((b) => (
            <li key={b.slug}>
              <Link href={`/books/${b.slug}`} className="block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
                <Card className="flex h-full gap-4 p-5 transition hover:shadow-[0_12px_30px_rgba(58,34,20,.18)]">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brown text-amber-soft" aria-hidden><BookOpenText size={24} /></span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="font-head text-2xl font-bold leading-snug text-brown">{tr(b.title, locale)}</span>
                    {b.author && <span className="text-sm font-semibold text-brown-500">{s.by}: {tr(b.author, locale)}</span>}
                    {b.description && <span className="text-sm text-brown-600">{tr(b.description, locale)}</span>}
                    <span className="mt-1 text-xs font-bold text-brown-500">{[b.hasIntro ? s.intro : null, s.chapters(b.chapterCount)].filter(Boolean).join(" · ")}</span>
                  </span>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
