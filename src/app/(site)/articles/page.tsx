import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { EmptyState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";
import { getS } from "@/i18n/strings-browse";
import { listArticles, listEras } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { ArticleCard } from "@/components/browse/article-card";
import { CardGrid } from "@/components/browse/era-card";
import { FilterChips } from "@/components/browse/filter-chips";

export const metadata: Metadata = { title: "Articles" };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ era?: string }> }) {
  const { locale } = await getMessages();
  const s = getS(locale);
  const { era } = await searchParams;
  const eras = await listEras();
  const active = eras.find((e) => e.slug === era)?.slug;
  const articles = await listArticles({ eraSlug: active });
  const chips = [{ key: "all", label: s.all, href: "/articles" }, ...eras.map((e) => ({ key: e.slug, label: tr(e.name, locale), href: `/articles?era=${e.slug}` }))];
  return (
    <>
      <PageHero title={s.articlesTitle} subtitle={s.articlesSub} />
      <div className="mt-8" />
      <FilterChips label={s.eraFilter} items={chips} active={active ?? "all"} />
      {articles.length === 0 ? <EmptyState title={s.noArticlesYet} /> : (
        <CardGrid>
          {articles.map((a) => <li key={a.slug}><ArticleCard a={a} locale={locale} s={s} tag={tr(eras.find((e) => e.slug === a.eraSlug)?.name, locale)} /></li>)}
        </CardGrid>
      )}
    </>
  );
}
