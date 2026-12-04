import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, SectionHeading } from "@/components/site/page-hero";
import { EmptyState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";
import { getS } from "@/i18n/strings-browse";
import { getEra, getTopic, listArticles } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { ArticleCard } from "@/components/browse/article-card";
import { CardGrid } from "@/components/browse/era-card";

type P = { params: Promise<{ slug: string; topic: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { topic } = await params;
  const t = await getTopic(topic);
  if (!t) return {};
  const { locale } = await getMessages();
  return { title: tr(t.name, locale) };
}

export default async function TopicPage({ params }: P) {
  const { slug, topic } = await params;
  const [era, t] = await Promise.all([getEra(slug), getTopic(topic)]);
  if (!era || !t || t.eraSlug !== slug) notFound();
  const { locale } = await getMessages();
  const s = getS(locale);
  const articles = await listArticles({ eraSlug: slug, topicSlug: topic });
  return (
    <>
      <PageHero eyebrow={`${s.topic} · ${tr(era.name, locale)}`} title={tr(t.name, locale)}>
        <Link href={`/eras/${slug}`} className="mt-2 inline-flex min-h-11 items-center font-semibold text-amber-soft underline underline-offset-4">{s.backToEra}</Link>
      </PageHero>
      <SectionHeading title={s.articles} />
      {articles.length === 0 ? <EmptyState title={s.noArticlesYet} /> : (
        <CardGrid>
          {articles.map((a) => <li key={a.slug}><ArticleCard a={a} locale={locale} s={s} /></li>)}
        </CardGrid>
      )}
    </>
  );
}
