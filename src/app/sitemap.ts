import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { absoluteUrl, STATIC_PATHS } from "@/lib/seo";

export const dynamic = "force-dynamic";

// Only Article has an updatedAt column; other entities get no lastmod rather than an invented one.
type Row = { slug: string; updatedAt?: Date };

/** Exported for the integration test. One URL per page (ml default, en by cookie on the same URL) => no hreflang. */
export async function buildSitemap(base: string): Promise<MetadataRoute.Sitemap> {
  const [articles, people, events, places, eras, books] = await Promise.all([
    db.article.findMany({ where: { status: "PUBLISHED", isDemo: false }, select: { slug: true, updatedAt: true } }),
    db.person.findMany({ where: { published: true, isDemo: false }, select: { slug: true } }),
    db.event.findMany({ where: { published: true, isDemo: false }, select: { slug: true } }),
    db.place.findMany({ where: { published: true, isDemo: false }, select: { slug: true } }),
    db.era.findMany({ where: { published: true }, select: { slug: true } }),
    db.book.findMany({ where: { published: true }, select: { slug: true, updatedAt: true, intro: { select: { published: true } }, chapters: { where: { published: true }, select: { number: true } } } }),
  ]);
  // Books: list, book home, introduction (its own page) and one page per published chapter.
  const bookUrls = books.length ? [{ url: absoluteUrl(base, "/books") }, ...books.flatMap((b) => [
    { url: absoluteUrl(base, `/books/${b.slug}`), lastModified: b.updatedAt },
    ...(b.intro?.published ? [{ url: absoluteUrl(base, `/books/${b.slug}/introduction`) }] : []),
    ...b.chapters.map((c) => ({ url: absoluteUrl(base, `/books/${b.slug}/chapters/${c.number}`) })),
  ])] : [];
  const rows = (prefix: string, list: Row[]) => list.map((r) => ({ url: absoluteUrl(base, `${prefix}/${r.slug}`), ...(r.updatedAt ? { lastModified: r.updatedAt } : {}) }));
  return [
    ...STATIC_PATHS.map((p) => ({ url: absoluteUrl(base, p) })),
    ...rows("/articles", articles), ...rows("/people", people), ...rows("/events", events), ...rows("/places", places), ...rows("/eras", eras),
    ...bookUrls,
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap(env.APP_URL);
}
