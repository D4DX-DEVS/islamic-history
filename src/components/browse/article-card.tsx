import { EntityCard } from "@/components/content/entity-card";
import { tr, type Article } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";

export function ArticleCard({ a, locale, s, tag }: { a: Article; locale: Locale; s: BrowseStrings; tag?: string }) {
  return <EntityCard href={`/articles/${a.slug}`} tag={tag} title={tr(a.title, locale)} meta={`${a.readingMinutes} ${s.minRead}`} sub={tr(a.summary, locale)} demo={a.demo} />;
}
