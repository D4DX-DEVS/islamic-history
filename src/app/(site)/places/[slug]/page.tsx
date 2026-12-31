import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DemoBadge } from "@/components/content/demo-badge";
import { LinkChips, Section } from "@/components/entities/bits";
import { MapView } from "@/components/maps/map-view";
import { getEvent, getPerson, getPlace } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { BookmarkToggle } from "@/components/entities/bookmark-toggle";
import { isBookmarked } from "@/lib/content/user-data";
import { buildMetadata, breadcrumbJsonLd, jsonLdString, placeJsonLd } from "@/lib/seo";
import { baseUrl, isDemoEntity } from "@/lib/seo-server";
import { getMessages } from "@/i18n/server";
import { getViewerSettings } from "@/server/viewer-settings";
import { getBookCitations } from "@/lib/books/links";
import { InBooks } from "@/components/books/related-links";
import { S } from "@/i18n/strings-entities";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const [p, { locale }] = await Promise.all([getPlace(slug), getMessages()]);
  if (!p) return {};
  return buildMetadata({ title: tr(p.name, locale), description: tr(p.description, locale), path: `/places/${slug}`, base: baseUrl(), locale, noindex: await isDemoEntity("place", slug) });
}

const compact = <T,>(a: (T | null)[]) => a.filter((x): x is T => x != null);

export default async function PlacePage({ params }: P) {
  const { slug } = await params;
  const { locale } = await getMessages();
  const s = S[locale];
  const p = await getPlace(slug);
  if (!p) notFound();
  const bookmarked = await isBookmarked("PLACE", slug);
  const [events, people] = await Promise.all([Promise.all(p.eventSlugs.map(getEvent)), Promise.all(p.personSlugs.map(getPerson))]);
  const hasCoords = p.lat != null && p.lng != null;

  const base = baseUrl();
  const NAME = tr(p.name, locale);
  const jsonLd = [placeJsonLd({ base, path: `/places/${slug}`, name: NAME, description: tr(p.description, locale).slice(0, 300) || undefined, lat: p.lat, lng: p.lng }), breadcrumbJsonLd(baseUrl(), [{ name: locale === "ml" ? "ഇസ്‌ലാമിക ചരിത്രം" : "Islamic History", path: "/" }, { name: locale === "ml" ? "സ്ഥലങ്ങൾ" : "Places", path: "/places" }, { name: NAME, path: `/places/${slug}` }])];
  return (
    <article className="pb-8">
      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(j) }} />)}
      <Link href="/places" className="text-sm font-semibold text-brown-500 underline">← {s.places.back}</Link>
      <header className="mt-4 rounded-[28px] bg-banner px-6 py-8 text-cream sm:px-11">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-amber-soft">{p.region} {p.demo && <DemoBadge />}<span className="ms-auto"><BookmarkToggle locale={locale} target="PLACE" slug={slug} initial={bookmarked} /></span></div>
        <h1 className="mt-2 font-head text-3xl leading-[1.4] sm:text-[42px]">{tr(p.name, locale)}</h1>
        {p.nameAr && <span lang="ar" className="arabic !text-[1.6rem] text-cream-300">{p.nameAr}</span>}
      </header>
      <p className="mt-6 text-[18px] leading-[2]">{tr(p.description, locale)}</p>
      {p.demo && <p className="mt-2 text-xs text-brown-600">{s.demoNote}</p>}
      {p.history && <Section title={s.places.history}><p className="text-[18px] leading-[2]">{tr(p.history, locale)}</p></Section>}

      <Section title={s.places.map}>
        {hasCoords ? (
          <>
            <MapView dataSaver={(await getViewerSettings()).dataSaver} locale={locale} center={[p.lat!, p.lng!]} zoom={8} pins={[{ lat: p.lat!, lng: p.lng!, label: tr(p.name, locale) }]} label={`${s.places.map}: ${tr(p.name, locale)}`}
              attribution={S[locale].maps.attribution} loading={S[locale].maps.loading} height={320} />
            <p className="mt-2 text-xs text-brown-600">{s.maps.honest}</p>
          </>
        ) : <p className="text-brown-600">{s.places.noCoords}</p>}
      </Section>

      {compact(events).length > 0 && <Section title={s.places.events}><LinkChips items={compact(events).map((x) => ({ href: `/events/${x.slug}`, label: tr(x.name, locale) }))} /></Section>}
      <InBooks items={await getBookCitations("place", slug)} locale={locale} />
      {compact(people).length > 0 && <Section title={s.places.people}><LinkChips items={compact(people).map((x) => ({ href: `/people/${x.slug}`, label: tr(x.name, locale) }))} /></Section>}
    </article>
  );
}
