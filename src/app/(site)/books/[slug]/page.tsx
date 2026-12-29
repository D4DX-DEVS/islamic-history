import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { BS } from "@/i18n/strings-books";
import { getBook } from "@/lib/books/repo";
import { getBookLinks } from "@/lib/books/links";
import { ChapterCard, IntroCard } from "@/components/books/chapter-card";
import { ContinueReading } from "@/components/books/chapter-reader";
import { RelatedContent } from "@/components/books/related-links";
import { periodLabel, yearsLabel } from "@/lib/books/period";
import { tr } from "@/lib/content/types";
import { buildMetadata } from "@/lib/seo";
import { baseUrl } from "@/lib/seo-server";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const [b, { locale }] = await Promise.all([getBook(slug), getMessages()]);
  if (!b) return {};
  return buildMetadata({ title: tr(b.title, locale), description: b.description ? tr(b.description, locale) : BS[locale].booksSub, path: `/books/${slug}`, base: baseUrl(), locale });
}

/** Book home: title, author, the Introduction (its own entry) and the chapter list with sub-headings. */
export default async function BookPage({ params }: P) {
  const { slug } = await params;
  const { locale } = await getMessages();
  const s = BS[locale];
  const [b, related] = await Promise.all([getBook(slug), getBookLinks(slug)]);
  if (!b) notFound();
  const first = b.intro ? `/books/${slug}/introduction` : b.chapters[0] ? `/books/${slug}/chapters/${b.chapters[0].number}` : null;
  return (
    <article className="pb-8">
      <Link href="/books" className="text-sm font-semibold text-brown-500 underline">← {s.allBooks}</Link>
      <header className="mt-4 rounded-[28px] bg-banner px-6 py-8 text-cream sm:px-11">
        <p className="text-sm font-semibold text-amber-soft">{periodLabel(slug, locale, b.years) ?? s.books}</p>
        <h1 className="mt-2 font-head text-3xl leading-[1.4] sm:text-[42px]">{tr(b.title, locale)}</h1>
        {b.periodName && <p className="mt-2 max-w-[760px] text-lg font-semibold leading-relaxed text-amber-soft max-sm:text-[15px]">{tr(b.periodName, locale)}</p>}
        {b.author && <p className="mt-2 text-lg text-cream-300">{s.by}: {tr(b.author, locale)}</p>}
        {b.description && <p className="mt-3 max-w-[720px] text-cream-300">{tr(b.description, locale)}</p>}
        <div className="flex flex-wrap gap-x-3">
          {first && <Link href={first} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900">{s.startReading}</Link>}
          <ContinueReading
            slug={slug}
            label={s.continueReading}
            places={[
              ...(b.intro ? [{ number: 0, label: tr(b.intro.title, locale), href: `/books/${slug}/introduction` }] : []),
              ...b.chapters.map((c) => ({ number: c.number, label: s.chapter(c.number), href: `/books/${slug}/chapters/${c.number}` })),
            ]}
          />
        </div>
      </header>

      <section aria-labelledby="contents" className="mt-8">
        <h2 id="contents" className="font-head text-[color:var(--heading)] text-2xl font-bold">{s.contents}</h2>
        {b.intro && <IntroCard href={`/books/${slug}/introduction`} label={tr(b.title, locale)} title={tr(b.intro.title, locale)} readLabel={s.readIntro} />}
        <ol className="mt-4 grid list-none grid-cols-1 items-start gap-4 p-0 lg:grid-cols-2">
          {b.chapters.map((c) => (
            <li key={c.number}>
              <ChapterCard href={`/books/${slug}/chapters/${c.number}`} number={c.number} label={s.chapter(c.number)} period={yearsLabel(c.years, locale)} title={tr(c.name, locale)} subheadings={c.subheadings} listLabel={s.inThisChapter} readLabel={s.startReading} />
            </li>
          ))}
        </ol>
      </section>
      <RelatedContent groups={related} locale={locale} />
    </article>
  );
}
