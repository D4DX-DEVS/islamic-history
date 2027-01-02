import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BookText } from "@/components/books/book-text";
import { getMessages } from "@/i18n/server";
import { BS } from "@/i18n/strings-books";
import { getBook, getBookChapter } from "@/lib/books/repo";
import { getChapterLinks } from "@/lib/books/links";
import { RelatedContent } from "@/components/books/related-links";
import { ChapterToc, ReadingProgress, RememberPlace } from "@/components/books/chapter-reader";
import { ReaderBar } from "@/components/books/reader-bar";
import { TopicIcon } from "@/components/books/topic-icon";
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

const navBox = "flex min-h-20 items-center gap-3 rounded-2xl border border-cream-300 bg-cream-50 px-4 py-3 hover:shadow-md sm:px-5";
const h2 = "flex items-center gap-3 font-head text-[color:var(--heading)] font-bold leading-snug";

/** One chapter: contents card at the side, banner, reading tools, then each sub-heading with its text, related
 *  content and the previous / next chapter. */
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
  const title = tr(c.name, locale);
  const toc = { items: c.subheadings.map((h) => ({ id: h.id, label: tr(h.heading, locale) })), title: s.inThisChapter, chapter: title };
  const hasToc = toc.items.length > 0;
  return (
    <article className="pb-8">
      <ReadingProgress targetId="book-reading" label={s.progress} />
      <RememberPlace slug={slug} number={c.number} />
      <p className="mb-4 flex flex-wrap items-center gap-x-2.5 text-sm font-semibold text-brown">
        <Link href={`/books/${slug}`} className="text-brown-500 underline">← {tr(c.book.title, locale)}</Link>
        <ChevronRight size={15} aria-hidden className="max-sm:hidden" />
        <span aria-hidden className="max-sm:hidden">{title}</span>
      </p>
      <div className={hasToc ? "lg:grid lg:grid-cols-[284px_minmax(0,1fr)] lg:gap-5" : undefined}>
        {hasToc && <aside aria-label={s.inThisChapter} className="hidden lg:block"><ChapterToc look="panel" {...toc} /></aside>}
        <div className="min-w-0">
          <header id="chapter-top" className="relative scroll-mt-4 overflow-hidden rounded-[24px] bg-banner text-cream">
            <Image
              src="/books/desert.webp" alt="" data-deco width={696} height={336} unoptimized priority
              className="h-28 w-full object-cover object-bottom [mask-image:linear-gradient(to_top,transparent,#000_55%)] sm:absolute sm:inset-y-0 sm:end-0 sm:h-full sm:w-[66%] sm:object-[62%_100%] sm:[mask-image:linear-gradient(to_right,transparent_22%,#000_66%)]"
            />
            <div className="relative px-5 pb-6 max-sm:pt-1 sm:w-[60%] sm:py-7 sm:pe-2 sm:ps-9">
              <h1 className="font-head text-[26px] font-bold leading-[1.4] text-amber-pale sm:text-[34px]">{title}</h1>
              {years && <p className="mt-2 font-semibold text-amber-soft">{years}</p>}
              <p className="mt-1 text-sm text-cream-300">{tr(c.book.title, locale)} · {s.minRead(c.minutes)}</p>
              {c.summary && <p className="mt-3 text-[15px] leading-relaxed text-cream-300 max-sm:text-sm">{c.summary}</p>}
            </div>
          </header>
          <ReaderBar
            look="tiles"
            title={bookLabel(slug, tr(book.title, locale), locale)}
            places={readerPlaces(book, locale)}
            current={c.number}
            targetId="book-reading"
            labels={{ chapters: s.chapterList, close: s.close, smaller: RS[locale].reader.smaller, larger: RS[locale].reader.larger, size: RS[locale].reader.fontSize }}
          />
          {hasToc && <nav aria-label={s.inThisChapter} className="mt-2 lg:hidden"><ChapterToc look="list" {...toc} /></nav>}

          <div id="book-reading" lang="ml" className="mt-5 w-full min-w-0 font-ml text-[18px] leading-[var(--lead,2)] sm:px-7">
            {c.description && <BookText verseBar text={c.description} notes={notes} footnoteLabel={s.footnote} />}
            {c.subheadings.map((h) => {
              const dates = yearsLabel(hasYears(h.years) ? h.years : c.years, locale);
              const heading = tr(h.heading, locale);
              return (
                <section key={h.id} aria-labelledby={`sh-${h.id}`} className="mt-9 border-t border-cream-300 pt-8">
                  <h2 id={`sh-${h.id}`} className={`${h2} scroll-mt-20 text-[1.45em] ${dates ? "" : "mb-4"}`}><TopicIcon text={heading} size={28} className="shrink-0 text-amber" />{heading}</h2>
                  {dates && <p className="mb-4 mt-1 text-[0.8em] font-semibold leading-relaxed text-brown-500">{dates}</p>}
                  <BookText verseBar text={h.body} notes={notes} footnoteLabel={s.footnote} />
                </section>
              );
            })}
            <div lang={locale} className="text-base leading-normal"><RelatedContent tags groups={related} locale={locale} /></div>
          </div>
          <nav aria-label={s.contents} className="mt-10 grid gap-4 sm:grid-cols-2">
            {prevHref ? (
              <Link href={prevHref} className={navBox}>
                <ChevronLeft size={24} aria-hidden className="shrink-0 text-brown" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs font-bold text-brown-500">{c.prev ? s.prev : s.intro}</span>
                  <span className="font-head font-bold text-brown">{c.prev ? tr(c.prev.name, locale) : s.intro}</span>
                  {c.prev && <span className="text-xs text-brown-600">{[s.chapter(c.prev.number), periodLabel(slug, locale, c.prev.years)].filter(Boolean).join(" · ")}</span>}
                </span>
              </Link>
            ) : <span className="max-sm:hidden" />}
            {c.next ? (
              <Link href={`/books/${slug}/chapters/${c.next.number}`} className={`${navBox} justify-end text-end`}>
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs font-bold text-brown-500">{s.next}</span>
                  <span className="font-head font-bold text-brown">{tr(c.next.name, locale)}</span>
                  <span className="text-xs text-brown-600">{[s.chapter(c.next.number), periodLabel(slug, locale, c.next.years)].filter(Boolean).join(" · ")}</span>
                </span>
                <ChevronRight size={24} aria-hidden className="shrink-0 text-brown" />
              </Link>
            ) : (
              <Link href={`/books/${slug}`} className={`${navBox} justify-end text-end font-head font-bold text-brown`}>{s.contents}</Link>
            )}
          </nav>
        </div>
      </div>
    </article>
  );
}
