import type { Metadata } from "next";
import { PageHero, SectionHeading } from "@/components/site/page-hero";
import { getMessages } from "@/i18n/server";
import { getFlags } from "@/lib/flags";
import { getS } from "@/i18n/strings-browse";
import { listArticles, listDynasties, listEras, listEvents, listPeople } from "@/lib/content/repo";
import type { PersonCategory } from "@/lib/content/types";
import { CardGrid, EraCard, eraCounts } from "@/components/browse/era-card";
import { DynastiesGrid, EntryCard, EventsGrid, PeopleGrid } from "@/components/browse/directory";
import { FilterChips } from "@/components/browse/filter-chips";

export const metadata: Metadata = { title: "Explore", description: "Eras, dynasties, people, events, timeline, glossary and maps." };

const CATS: PersonCategory[] = ["PROPHET", "SAHABA", "AHL_BAYT", "CALIPH", "SCHOLAR", "RULER", "SCIENTIST", "KERALA_FIGURE", "OTHER"];

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { locale } = await getMessages();
  const s = getS(locale);
  const sp = await searchParams;
  const category = CATS.find((c) => c === sp.category);
  const flags = await getFlags();
  const [eras, dynasties, people, events] = await Promise.all([listEras(), listDynasties(), listPeople({ category }), listEvents()]);
  const counts = await eraCounts(eras, listArticles);
  const chips = [{ key: "all", label: s.all, href: "/explore#people" }, ...CATS.map((c) => ({ key: c, label: s.cat[c], href: `/explore?category=${c}#people` }))];

  return (
    <>
      <PageHero eyebrow={s.exploreEyebrow} title={s.exploreTitle} />

      <section id="eras" className="scroll-mt-24">
        <SectionHeading title={s.eras} />
        <CardGrid>
          {eras.map((e) => <li key={e.slug}><EraCard era={e} count={counts[e.slug] ?? 0} locale={locale} s={s} /></li>)}
        </CardGrid>
      </section>

      <section id="dynasties" className="scroll-mt-24">
        <SectionHeading title={s.dynasties} />
        <DynastiesGrid dynasties={dynasties} s={s} locale={locale} />
      </section>

      <section id="people" className="scroll-mt-24">
        <SectionHeading title={s.people} />
        <FilterChips label={s.category} items={chips} active={category ?? "all"} />
        <PeopleGrid people={people} s={s} locale={locale} />
      </section>

      <section id="events" className="scroll-mt-24">
        <SectionHeading title={s.events} />
        <EventsGrid events={events} s={s} locale={locale} />
      </section>

      <div className="mt-11 grid gap-4 md:grid-cols-3">
        <EntryCard href="/timeline" title={s.timeline} hint={s.timelineHint} cta={s.openTimelineCta} />
        <EntryCard href="/glossary" title={s.glossary} hint={s.glossaryHint} cta={s.openGlossary} />
        {flags.featureMaps && <EntryCard href="/maps" title={s.openMaps} hint={s.mapsHint} cta={s.openMapsCta} />}
      </div>
    </>
  );
}
