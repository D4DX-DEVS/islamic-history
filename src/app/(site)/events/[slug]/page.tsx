import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { DemoBadge } from "@/components/content/demo-badge";
import { Fact, LinkChips, Section, yearLabel } from "@/components/entities/bits";
import { getArticle, getEvent, getPerson, getPlace, listMaps } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { HIJRI_MONTHS } from "@/lib/hijri";
import { BookmarkToggle } from "@/components/entities/bookmark-toggle";
import { isBookmarked } from "@/lib/content/user-data";
import { buildMetadata, breadcrumbJsonLd, jsonLdString, eventJsonLd } from "@/lib/seo";
import { baseUrl, isDemoEntity } from "@/lib/seo-server";
import { getMessages } from "@/i18n/server";
import { getBookCitations } from "@/lib/books/links";
import { InBooks } from "@/components/books/related-links";
import { S } from "@/i18n/strings-entities";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const [e, { locale }] = await Promise.all([getEvent(slug), getMessages()]);
  if (!e) return {};
  return buildMetadata({ title: tr(e.name, locale), description: tr(e.description, locale), path: `/events/${slug}`, base: baseUrl(), locale, noindex: await isDemoEntity("event", slug) });
}

const compact = <T,>(a: (T | null)[]) => a.filter((x): x is T => x != null);

export default async function EventPage({ params }: P) {
  const { slug } = await params;
  const { locale } = await getMessages();
  const s = S[locale];
  const e = await getEvent(slug);
  if (!e) notFound();
  const bookmarked = await isBookmarked("EVENT", slug);

  const [place, people, articles, maps] = await Promise.all([
    e.placeSlug ? getPlace(e.placeSlug) : null,
    Promise.all(e.personSlugs.map(getPerson)),
    Promise.all(e.articleSlugs.map(getArticle)),
    listMaps(),
  ]);
  const map = maps.find((m) => m.pins.some((p) => p.eventSlug === e.slug));
  const month = e.hijriMonth ? HIJRI_MONTHS[locale][e.hijriMonth - 1] : null;
  const dayMonth = e.hijriDay && month ? `${e.hijriDay} ${month}` : null;
  const date = [dayMonth, yearLabel(locale, e.yearHijri, e.yearGreg)].filter(Boolean).join(" · ") || s.timeline.yearUnknown;
  const sections: [string, string | undefined][] = [[s.events.causes, tr(e.causes, locale)], [s.events.outcome, tr(e.outcome, locale)], [s.events.significance, tr(e.significance, locale)]];

  const base = baseUrl();
  const NAME = tr(e.name, locale);
  const jsonLd = [eventJsonLd({ base, path: `/events/${slug}`, name: NAME, description: tr(e.description, locale).slice(0, 300) || undefined, year: e.yearGreg }), breadcrumbJsonLd(baseUrl(), [{ name: locale === "ml" ? "ഇസ്‌ലാമിക ചരിത്രം" : "Islamic History", path: "/" }, { name: locale === "ml" ? "സംഭവങ്ങൾ" : "Events", path: "/events" }, { name: NAME, path: `/events/${slug}` }])];
  return (
    <article className="pb-8">
      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(j) }} />)}
      <Link href="/events" className="text-sm font-semibold text-brown-500 underline">← {s.events.back}</Link>
      <header className="mt-4 rounded-[28px] bg-banner px-6 py-8 text-cream sm:px-11">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-amber-soft">{s.events.types[e.type]} {e.demo && <DemoBadge />}<span className="ms-auto"><BookmarkToggle locale={locale} target="EVENT" slug={slug} initial={bookmarked} /></span></div>
        <h1 className="mt-2 font-head text-3xl leading-[1.4] sm:text-[42px]">{tr(e.name, locale)}</h1>
        <p className="mt-2 text-lg text-cream-300">{date}</p>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="mt-8 text-[18px] leading-[2]">{tr(e.description, locale)}</p>
          {e.demo && <p className="mt-2 text-xs text-brown-600">{s.demoNote}</p>}
          {sections.map(([title, text]) => text ? <Section key={title} title={title}><p className="text-[18px] leading-[2]">{text}</p></Section> : null)}
          {compact(people).length > 0 && <Section title={s.events.people}><LinkChips items={compact(people).map((x) => ({ href: `/people/${x.slug}`, label: tr(x.name, locale) }))} /></Section>}
          {compact(articles).length > 0 && <Section title={s.events.articles}><LinkChips items={compact(articles).map((x) => ({ href: `/articles/${x.slug}`, label: tr(x.title, locale) }))} /></Section>}
          <InBooks items={await getBookCitations("event", slug)} locale={locale} />
        </div>
        <aside>
          <Card className="mt-8 p-5">
            <dl className="flex flex-col gap-3">
              <Fact label={s.events.date}>{date}</Fact>
              <Fact label={s.events.type}>{s.events.types[e.type]}</Fact>
              {place && <Fact label={s.events.place}><Link className="underline" href={`/places/${place.slug}`}>{tr(place.name, locale)}</Link></Fact>}
              {e.region && <Fact label={s.places.region}>{e.region}</Fact>}
            </dl>
            {map && <Link href={`/maps/${map.slug}`} className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-brown px-5 text-sm font-bold text-amber-soft focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">{s.events.onMap}</Link>}
            {!map && place?.lat != null && <Link href={`/places/${place.slug}`} className="mt-4 inline-flex min-h-[44px] items-center rounded-full bg-brown px-5 text-sm font-bold text-amber-soft focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">{s.events.onMap}</Link>}
          </Card>
        </aside>
      </div>
    </article>
  );
}
