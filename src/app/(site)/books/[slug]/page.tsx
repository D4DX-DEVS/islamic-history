import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { BS } from "@/i18n/strings-books";
import { getBook } from "@/lib/books/repo";
import { getBookLinks } from "@/lib/books/links";
import { ContinueReading } from "@/components/books/chapter-reader";
import { RelatedContent } from "@/components/books/related-links";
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
        <p className="text-sm font-semibold text-amber-soft">{s.books}</p>
        <h1 className="mt-2 font-head text-3xl leading-[1.4] sm:text-[42px]">{tr(b.title, locale)}</h1>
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
        <h2 id="contents" className="font-head text-2xl font-bold text-brown">{s.contents}</h2>
        <ol className="mt-4 grid list-none gap-3 p-0">
          {b.intro && (
            <li>
              <Link href={`/books/${slug}/introduction`} className="flex min-h-11 items-center gap-3 rounded-card border border-cream-300 bg-cream-50 px-5 py-4 hover:shadow-md">
                <span className="font-head text-xl font-bold text-brown">{tr(b.intro.title, locale)}</span>
              </Link>
            </li>
          )}
          {b.chapters.map((c) => (
            <li key={c.number} className="rounded-card border border-cream-300 bg-cream-50">
              <Link href={`/books/${slug}/chapters/${c.number}`} className="flex min-h-11 flex-col gap-0.5 px-5 py-4 hover:underline">
                <span className="text-sm font-bold text-brown-500">{s.chapter(c.number)}</span>
                <span className="font-head text-xl font-bold leading-snug text-brown">{tr(c.name, locale)}</span>
              </Link>
              {c.subheadings.length > 0 && (
                <details className="border-t border-cream-300 px-5 py-2 text-sm text-brown-600">
                  <summary className="min-h-9 cursor-pointer py-1.5 font-semibold text-brown-500">{s.inThisChapter} ({c.subheadings.length})</summary>
                  <ul className="list-disc pb-2 ps-5 leading-[1.9]">{c.subheadings.map((h, i) => <li key={i}>{h}</li>)}</ul>
                </details>
              )}
            </li>
          ))}
        </ol>
      </section>
      <RelatedContent groups={related} locale={locale} />
    </article>
  );
}
