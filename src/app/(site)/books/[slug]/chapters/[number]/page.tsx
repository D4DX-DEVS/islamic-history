import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookText } from "@/components/books/book-text";
import { getMessages } from "@/i18n/server";
import { BS } from "@/i18n/strings-books";
import { getBook, getBookChapter } from "@/lib/books/repo";
import { getChapterLinks } from "@/lib/books/links";
import { RelatedContent } from "@/components/books/related-links";
import { ChapterToc, ReadingProgress, RememberPlace } from "@/components/books/chapter-reader";
import { ReaderBar } from "@/components/books/reader-bar";
import { S as RS } from "@/i18n/strings-reader";
import { hasYears, periodLabel, yearsLabel } from "@/lib/books/period";
import { bookLabel, readerPlaces } from "@/lib/books/places";
import { tr } from "@/lib/content/types";
import { buildMetadata } from "@/lib/seo";
import { baseUrl } from "@/lib/seo-server";

type P = { params: Promise<{ slug: string; number: string }> };
const num = (v: string) => (/^\d{1,4}$/.test(v) ? Number(v) : NaN);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug, number } = await params;
  const n = num(number);
  if (!Number.isFinite(n)) return {};
  const [c, { locale }] = await Promise.all([getBookChapter(slug, n), getMessages()]);
  if (!c) return {};
  return buildMetadata({ title: `${tr(c.name, locale)} · ${tr(c.book.title, locale)}`, description: `${BS[locale].chapter(c.number)}: ${tr(c.name, locale)}`, path: `/books/${slug}/chapters/${n}`, base: baseUrl(), locale });
}

/** One chapter: number, name, description, then each sub-heading with its text, and the chapter's footnotes. */
export default async function BookChapterPage({ params }: P) {
  const { slug, number } = await params;
  const n = num(number);
  if (!Number.isFinite(n)) notFound();
  const { locale } = await getMessages();
  const s = BS[locale];
  const [book, c, related] = await Promise.all([getBook(slug), getBookChapter(slug, n), getChapterLinks(slug, n)]);
  if (!book || !c) notFound();
  const notes = Object.fromEntries(c.footnotes.map((f) => [f.number, f.text]));
  const years = yearsLabel(c.years, locale);
  const prevHref = c.prev ? `/books/${slug}/chapters/${c.prev.number}` : c.book.hasIntro ? `/books/${slug}/introduction` : null;
  return (
    <article className="pb-8">
      <ReadingProgress targetId="book-reading" label={s.progress} />
      <RememberPlace slug={slug} number={c.number} />
      <Link href={`/books/${slug}`} className="text-sm font-semibold text-brown-500 underline">← {tr(c.book.title, locale)}</Link>
      <header className="mt-4 rounded-[28px] bg-banner px-6 py-8 text-cream sm:px-11">
        <h1 className="font-head text-3xl leading-[1.4] sm:text-[42px]">{tr(c.name, locale)}</h1>
        {years && <p className="mt-2 font-semibold text-amber-soft">{years}</p>}
        <p className="mt-1 text-sm text-cream-300">{tr(c.book.title, locale)} · {s.minRead(c.minutes)}</p>
        {c.summary && <p className="mt-3 max-w-[760px] text-cream-300 max-sm:text-sm">{c.summary}</p>}
      </header>
      <ReaderBar
        title={bookLabel(slug, tr(book.title, locale), locale)}
        places={readerPlaces(book, locale)}
        current={c.number}
        targetId="book-reading"
        labels={{ chapters: s.chapterList, close: s.close, smaller: RS[locale].reader.smaller, larger: RS[locale].reader.larger, size: RS[locale].reader.fontSize }}
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div id="book-reading" lang="ml" className="mx-auto w-full min-w-0 max-w-[760px] font-ml text-[18px] leading-[var(--lead,2)]">
          {c.description && <BookText text={c.description} notes={notes} footnoteLabel={s.footnote} />}
          {c.subheadings.map((h) => {
            const dates = yearsLabel(hasYears(h.years) ? h.years : c.years, locale);
            return (
            <section key={h.id} aria-labelledby={`sh-${h.id}`} className="mt-10">
              <h2 id={`sh-${h.id}`} className={`scroll-mt-24 font-head text-[color:var(--heading)] text-[1.45em] font-bold leading-snug ${dates ? "" : "mb-4"}`}>{tr(h.heading, locale)}</h2>
              {dates && <p className="mb-4 mt-1 text-[0.8em] font-semibold leading-relaxed text-brown-500">{dates}</p>}
              <BookText text={h.body} notes={notes} footnoteLabel={s.footnote} />
            </section>
            );
          })}
          <div lang={locale} className="text-base leading-normal"><RelatedContent groups={related} locale={locale} /></div>
          <nav aria-label={s.contents} className="mt-10 grid gap-3 sm:grid-cols-2">
            {prevHref ? (
              <Link href={prevHref} className="flex min-h-11 flex-col rounded-card border border-cream-300 bg-cream-50 px-5 py-3 hover:shadow-md">
                <span className="text-xs font-bold text-brown-500">← {c.prev ? s.prev : s.intro}</span>
                <span className="font-head font-bold text-brown">{c.prev ? tr(c.prev.name, locale) : s.intro}</span>
                {c.prev && <span className="text-xs text-brown-600">{[s.chapter(c.prev.number), periodLabel(slug, locale, c.prev.years)].filter(Boolean).join(" · ")}</span>}
              </Link>
            ) : <span />}
            {c.next ? (
              <Link href={`/books/${slug}/chapters/${c.next.number}`} className="flex min-h-11 flex-col items-end rounded-card border border-cream-300 bg-cream-50 px-5 py-3 text-end hover:shadow-md">
                <span className="text-xs font-bold text-brown-500">{s.next} →</span>
                <span className="font-head font-bold text-brown">{tr(c.next.name, locale)}</span>
                <span className="text-xs text-brown-600">{[s.chapter(c.next.number), periodLabel(slug, locale, c.next.years)].filter(Boolean).join(" · ")}</span>
              </Link>
            ) : (
              <Link href={`/books/${slug}`} className="flex min-h-11 flex-col items-end justify-center rounded-card border border-cream-300 bg-cream-50 px-5 py-3 text-end font-head font-bold text-brown hover:shadow-md">{s.contents}</Link>
            )}
          </nav>
        </div>
        {c.subheadings.length > 0 && (
          <aside aria-label={s.inThisChapter} className="order-first lg:order-none">
            <ChapterToc items={c.subheadings.map((h) => ({ id: h.id, label: tr(h.heading, locale) }))} title={s.inThisChapter} />
          </aside>
        )}
      </div>
    </article>
  );
}
