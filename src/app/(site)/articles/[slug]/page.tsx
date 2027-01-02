import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { getViewerSettings } from "@/server/viewer-settings";
import { getBookCitations } from "@/lib/books/links";
import { InBooks } from "@/components/books/related-links";
import { S } from "@/i18n/strings-reader";
import { tr, type L10n } from "@/lib/content/types";
import { getAdjacentArticles, getArticle, getEra, getEvent, getGlossaryTerm, getPerson, getPlace, getQuiz, getTopic } from "@/lib/content/repo";
import { absoluteUrl, articleJsonLd, breadcrumbJsonLd, buildMetadata, jsonLdString } from "@/lib/seo";
import { baseUrl } from "@/lib/seo-server";
import { ReaderShell } from "@/components/reader/reader-shell";
import { ArticleEndMatter } from "@/components/reader/article-end-matter";
import type { EntityMap } from "@/components/reader/article-body";
import type { GlossaryMap } from "@/components/reader/glossary-text";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [a, { locale }] = await Promise.all([getArticle(slug), getMessages()]);
  if (!a) return { title: "കണ്ടെത്തിയില്ല" };
  const base = baseUrl();
  return buildMetadata({
    title: tr(a.title, locale), description: tr(a.summary, locale), path: `/articles/${slug}`, base, locale, type: "article",
    publishedTime: a.publishedAt, image: absoluteUrl(base, `/api/share-card?slug=${encodeURIComponent(slug)}`), noindex: !!a.demo,
  });
}

type Rel = { name: L10n; href: string };
const compact = <T,>(l: (T | null)[]): T[] => l.filter((x): x is T => x != null);

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();
  const { locale } = await getMessages();

  // Entities referenced from body blocks AND the article's related lists.
  const blockEntities = article.body.flatMap((b) => (b.type === "entity" ? [{ kind: b.kind, slug: b.slug }] : []));
  const lookup = async (kind: "person" | "event" | "place", s: string): Promise<[string, Rel] | null> => {
    const e = kind === "person" ? await getPerson(s) : kind === "event" ? await getEvent(s) : await getPlace(s);
    return e ? [`${kind}:${s}`, { name: e.name, href: `/${kind === "person" ? "people" : kind === "event" ? "events" : "places"}/${s}` }] : null;
  };
  const wanted = [
    ...blockEntities,
    ...article.personSlugs.map((s) => ({ kind: "person" as const, slug: s })),
    ...article.eventSlugs.map((s) => ({ kind: "event" as const, slug: s })),
    ...article.placeSlugs.map((s) => ({ kind: "place" as const, slug: s })),
  ];
  const [found, terms, era, topic, quiz, adj, inBooks] = await Promise.all([
    Promise.all(wanted.map((w) => lookup(w.kind, w.slug))),
    Promise.all(article.glossarySlugs.map((g) => getGlossaryTerm(g))),
    getEra(article.eraSlug),
    article.topicSlug ? getTopic(article.topicSlug) : Promise.resolve(null),
    article.quizSlug ? getQuiz(article.quizSlug) : Promise.resolve(null),
    getAdjacentArticles(slug),
    getBookCitations("article", slug),
  ]);
  const entities: EntityMap = Object.fromEntries(compact(found));
  const glossary: GlossaryMap = Object.fromEntries(compact(terms).map((g) => [g.slug, { term: g.term, short: g.short }]));
  const rel = (kind: string, slugs: string[]) => slugs.map((s) => entities[`${kind}:${s}`]).filter(Boolean);

  const s = S[locale].reader;
  const crumb = <span aria-hidden className="text-brown-500">›</span>;

  const base = baseUrl();
  const title = tr(article.title, locale);
  const jsonLd = [
    articleJsonLd({ base, path: `/articles/${slug}`, headline: title, description: tr(article.summary, locale) || undefined, datePublished: article.publishedAt, image: absoluteUrl(base, `/api/share-card?slug=${encodeURIComponent(slug)}`), inLanguage: locale }),
    breadcrumbJsonLd(base, [
      { name: locale === "ml" ? "ഇസ്‌ലാമിക ചരിത്രം" : "Islamic History", path: "/" },
      ...(era ? [{ name: tr(era.name, locale), path: `/eras/${era.slug}` }] : []),
      { name: title, path: `/articles/${slug}` },
    ]),
  ];
  return (
    <div className="pb-16">
      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(j) }} />)}
      {/* Starts in line with the article card, which has the 200px contents card and a 16px gap before it. */}
      <p className="mb-2 flex flex-wrap items-center gap-x-2 text-[15px] font-semibold text-brown lg:ps-[216px]">
        {era && (
          <Link href={`/eras/${era.slug}`} className="inline-flex min-h-11 items-center text-brown-500 underline-offset-4 hover:underline" aria-label={`${s.breadcrumbEra}: ${tr(era.name, locale)}`}>
            ← {tr(era.name, locale)}
          </Link>
        )}
        {topic && <>{era && crumb}<span>{tr(topic.name, locale)}</span></>}
        {(era || topic) && <span className="max-sm:hidden">{crumb}</span>}
        <span className="max-sm:hidden">{title}</span>
      </p>
      <ReaderShell
        dataSaver={(await getViewerSettings()).dataSaver}
        locale={locale}
        glossary={glossary}
        entities={entities}
        article={{
          slug: article.slug, title: article.title, summary: article.summary, keyPoints: article.keyPoints, body: article.body,
          readingMinutes: article.readingMinutes, audioUrl: article.audioUrl, demo: article.demo, cover: article.cover,
        }}
      >
        <InBooks items={inBooks} locale={locale} />
        <ArticleEndMatter
          locale={locale}
          references={article.references}
          reviewedBy={article.reviewedBy}
          people={rel("person", article.personSlugs)}
          events={rel("event", article.eventSlugs)}
          places={rel("place", article.placeSlugs)}
          quiz={quiz ? { slug: quiz.slug, title: quiz.title } : undefined}
          prev={adj.prev}
          next={adj.next}
        />
      </ReaderShell>
    </div>
  );
}
