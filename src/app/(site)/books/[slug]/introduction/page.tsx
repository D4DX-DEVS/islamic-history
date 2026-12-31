import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookText } from "@/components/books/book-text";
import { ReadingProgress, RememberPlace } from "@/components/books/chapter-reader";
import { getMessages } from "@/i18n/server";
import { BS } from "@/i18n/strings-books";
import { getBook, getBookIntro } from "@/lib/books/repo";
import { ReaderBar } from "@/components/books/reader-bar";
import { S as RS } from "@/i18n/strings-reader";
import { periodLabel } from "@/lib/books/period";
import { bookLabel, readerPlaces } from "@/lib/books/places";
import { tr } from "@/lib/content/types";
import { buildMetadata } from "@/lib/seo";
import { baseUrl } from "@/lib/seo-server";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const [i, { locale }] = await Promise.all([getBookIntro(slug), getMessages()]);
  if (!i) return {};
  return buildMetadata({ title: `${tr(i.title, locale)} · ${tr(i.book.title, locale)}`, description: BS[locale].booksSub, path: `/books/${slug}/introduction`, base: baseUrl(), locale });
}

/** The Introduction (Aamukham) is its own section: numbered parts, an author signature and its own footnotes. */
export default async function BookIntroPage({ params }: P) {
  const { slug } = await params;
  const { locale } = await getMessages();
  const s = BS[locale];
  const [book, i] = await Promise.all([getBook(slug), getBookIntro(slug)]);
  if (!book || !i) notFound();
  return (
    <article className="pb-8">
      <Link href={`/books/${slug}`} className="text-sm font-semibold text-brown-500 underline">← {tr(i.book.title, locale)}</Link>
      <header className="mt-4 rounded-[28px] bg-banner px-6 py-8 text-cream sm:px-11">
        <p className="text-sm font-semibold text-amber-soft">{tr(i.book.title, locale)}</p>
        <h1 className="mt-2 font-head text-3xl leading-[1.4] sm:text-[42px]">{tr(i.title, locale)}</h1>
        <p className="mt-2 text-sm text-cream-300">{[periodLabel(slug, locale, book.years), s.minRead(i.minutes)].filter(Boolean).join(" · ")}</p>
      </header>
      <ReaderBar
        title={bookLabel(slug, tr(book.title, locale), locale)}
        places={readerPlaces(book, locale)}
        current={0}
        targetId="book-reading"
        labels={{ chapters: s.chapterList, close: s.close, smaller: RS[locale].reader.smaller, larger: RS[locale].reader.larger, size: RS[locale].reader.fontSize }}
      />
      <ReadingProgress targetId="book-reading" label={s.progress} />
      <RememberPlace slug={slug} number={0} />
      <div id="book-reading" lang="ml" className="mx-auto mt-8 max-w-[860px] font-ml text-[18px] leading-[var(--lead,2)]">
        <div className="rounded-[24px] border border-cream-300 border-t-4 border-t-amber bg-cream-50 p-9 shadow-[0_4px_14px_rgba(58,34,20,.06)] max-sm:rounded-card max-sm:p-4">
        <BookText lead text={i.body} notes={Object.fromEntries(i.footnotes.map((f) => [f.number, f.text]))} footnoteLabel={s.footnote} />
        {i.signature && <p className="mt-6 text-end font-bold text-brown">{i.signature}</p>}
        </div>
        {i.firstChapter && (
          <nav aria-label={s.contents} className="mt-10 flex justify-end">
            <Link href={`/books/${slug}/chapters/${i.firstChapter.number}`} className="flex min-h-11 max-w-[360px] flex-col items-end rounded-card border border-cream-300 bg-cream-50 px-5 py-3 text-end hover:shadow-md">
              <span className="text-xs font-bold text-brown-500">{s.chapter(i.firstChapter.number)} →</span>
              <span className="font-head font-bold text-brown">{tr(i.firstChapter.name, locale)}</span>
            </Link>
          </nav>
        )}
      </div>
    </article>
  );
}
