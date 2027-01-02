import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, SectionHeading } from "@/components/site/page-hero";
import { DemoBadge } from "@/components/content/demo-badge";
import { EmptyState } from "@/components/ui/states";
import { baseUrl } from "@/lib/seo-server";
import { breadcrumbJsonLd, buildMetadata, jsonLdString } from "@/lib/seo";
import { getMessages } from "@/i18n/server";
import { getViewerSettings } from "@/server/viewer-settings";
import { getBookCitations } from "@/lib/books/links";
import { InBooks } from "@/components/books/related-links";
import { getS } from "@/i18n/strings-browse";
import { getEra, getPeopleBySlugs, listArticles, listEvents, listTopics } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { eraDates } from "@/components/browse/format";
import { EventsGrid, PeopleGrid } from "@/components/browse/directory";
import { DownloadPackage } from "@/components/offline/download-package";
import { AudioPlayer } from "@/components/reader/audio-player";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const era = await getEra((await params).slug);
  if (!era) return {};
  const { locale } = await getMessages();
  return buildMetadata({ title: tr(era.name, locale), description: tr(era.intro, locale), path: `/eras/${era.slug}`, base: baseUrl(), locale });
}

const btn = "inline-flex min-h-12 items-center rounded-xl border-2 border-brown bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";

export default async function EraPage({ params }: P) {
  const { slug } = await params;
  const era = await getEra(slug);
  if (!era) notFound();
  const { locale } = await getMessages();
  const s = getS(locale);
  const [topics, articles, events, inBooks] = await Promise.all([listTopics(slug), listArticles({ eraSlug: slug }), listEvents({ eraSlug: slug }), getBookCitations("era", slug)]);
  const personSlugs = [...new Set([...articles.flatMap((a) => a.personSlugs), ...events.flatMap((e) => e.personSlugs)])];
  // One query for everyone, then back in order of first mention.
  const bySlug = new Map((await getPeopleBySlugs(personSlugs)).map((p) => [p.slug, p]));
  const people = personSlugs.flatMap((p) => bySlug.get(p) ?? []);
  const d = eraDates(era, s.hijriUnit, s.gregUnit);
  const topicCount = (t: string) => articles.filter((a) => a.topicSlug === t).length;

  const jsonLd = breadcrumbJsonLd(baseUrl(), [
    { name: locale === "ml" ? "ഇസ്‌ലാമിക ചരിത്രം" : "Islamic History", path: "/" },
    { name: tr(era.name, locale), path: `/eras/${era.slug}` },
  ]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <PageHero eyebrow={`${s.era} ${String(era.order).padStart(2, "0")} · ${s.breadcrumbExplore} › ${s.eras}`} title={tr(era.name, locale)} subtitle={tr(era.intro, locale)}>
        <p className="mt-2 flex flex-wrap gap-x-5 text-lg font-semibold text-amber-soft">
          {d.greg && <span>{d.greg}</span>}
          {d.hijri && <span>{d.hijri}</span>}
          {!d.greg && !d.hijri && <span>{s.datesUnknown}</span>}
        </p>
      </PageHero>

      <section>
        <SectionHeading title={s.topics} />
        {topics.length === 0 ? <EmptyState title={s.noTopics} /> : (
          <ul className="flex list-none flex-wrap gap-2 p-0">
            {topics.map((t) => (
              <li key={t.slug}>
                <Link href={`/eras/${slug}/topics/${t.slug}`} className="inline-flex min-h-11 items-center rounded-full border border-cream-400 px-5 hover:bg-cream-200 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
                  {tr(t.name, locale)} ({topicCount(t.slug)})
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-4"><DownloadPackage dataSaver={(await getViewerSettings()).dataSaver} kind="era" slug={slug} title={tr(era.name, locale)} articleSlugs={articles.map((a) => a.slug)} audioUrls={articles.flatMap((a) => (a.audioUrl ? [a.audioUrl] : []))} locale={locale} /></div>
      {articles.some((a) => a.audioUrl) && <div className="mt-4"><AudioPlayer title={tr(era.name, locale)} locale={locale} playlist={articles.filter((a) => a.audioUrl).map((a) => ({ slug: a.slug, title: tr(a.title, locale), audioUrl: a.audioUrl! }))} /></div>}

      <section>
        <SectionHeading title={s.articlesInOrder} />
        {articles.length === 0 ? <EmptyState title={s.noArticlesYet} /> : (
          <ol className="m-0 list-none space-y-2 p-0">
            {articles.map((a, i) => (
              <li key={a.slug}>
                <Link href={`/articles/${a.slug}`} className="flex min-h-14 flex-wrap items-center gap-x-3 rounded-card border border-cream-300 bg-cream-50 px-4 py-2 hover:shadow-[0_12px_30px_rgba(58,34,20,.18)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
                  <b className="text-brown-500">{i + 1}.</b>
                  <span className="font-head text-lg font-bold">{tr(a.title, locale)}</span>
                  {a.demo && <DemoBadge />}
                  <span className="ms-auto text-sm text-brown-600">{a.readingMinutes} {s.minRead}</span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <SectionHeading title={s.keyPeople} />
        {people.length === 0 ? <EmptyState title={s.noPeople2} /> : <PeopleGrid people={people} s={s} locale={locale} />}
      </section>

      <section>
        <SectionHeading title={s.keyEvents} />
        <EventsGrid events={events} s={s} locale={locale} />
      </section>

      <InBooks items={inBooks} locale={locale} />

      <div className="mt-11 flex flex-wrap gap-3">
        <Link href={`/timeline?era=${slug}`} className={btn}>{s.eraTimeline}</Link>
        <Link href="/maps" className={btn}>{s.eraMap}</Link>
      </div>
    </>
  );
}
