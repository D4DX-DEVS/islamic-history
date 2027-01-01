import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Hourglass, Library, MapPinned, ScrollText, UsersRound, Waypoints } from "lucide-react";
import { PageHero, SectionHeading } from "@/components/site/page-hero";
import { EmptyState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";
import { getFlags } from "@/lib/flags";
import { getS } from "@/i18n/strings-browse";
import { listDynasties, listEras, listEvents, listPeople } from "@/lib/content/repo";
import type { PersonCategory } from "@/lib/content/types";
import { CardGrid, EraCard, eraCounts } from "@/components/browse/era-card";
import { DynastiesGrid, EntryCard, EventsGrid, PeopleGrid } from "@/components/browse/directory";
import { FilterChips } from "@/components/browse/filter-chips";
import { BS } from "@/i18n/strings-books";
import { listBooks } from "@/lib/books/repo";

export const metadata: Metadata = { title: "വിഷയങ്ങൾ", description: "കാലഘട്ടങ്ങൾ, രാജവംശങ്ങൾ, വ്യക്തിത്വങ്ങൾ, സംഭവങ്ങൾ, കാലരേഖ, നിഘണ്ടു, ഭൂപടങ്ങൾ." };

// People and events are previewed here (the full lists have their own pages): rendering every card made Explore slow.
const PREVIEW = 12;
const ViewAll = ({ href, label, line = false }: { href: string; label: string; line?: boolean }) => (
  <p className="mt-2 text-end max-sm:text-sm"><Link href={href} className={`inline-flex min-h-11 items-center font-semibold text-brown-500 hover:text-brown ${line ? "border-b-2 border-amber/40" : "underline"}`}>{label}</Link></p>
);

const CATS: PersonCategory[] = ["PROPHET", "SAHABA", "AHL_BAYT", "CALIPH", "SCHOLAR", "RULER", "SCIENTIST", "KERALA_FIGURE", "OTHER"];

export default async function ExplorePage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { locale } = await getMessages();
  const s = getS(locale);
  const sp = await searchParams;
  const category = CATS.find((c) => c === sp.category);
  const flags = await getFlags();
  const [eras, dynasties, people, events, books] = await Promise.all([listEras(), listDynasties(), listPeople({ category }), listEvents(), listBooks()]);
  const bs = BS[locale];
  const counts = eraCounts(eras);
  const chips = [{ key: "all", label: s.all, href: "/explore#people" }, ...CATS.map((c) => ({ key: c, label: s.cat[c], href: `/explore?category=${c}#people` }))];

  return (
    <div className="explore-page">
      <PageHero eyebrow={s.exploreEyebrow} title={s.exploreTitle} compact />

      <section id="eras" className="scroll-mt-24">
        <SectionHeading title={s.eras} icon={BookOpen} />
        {eras.length === 0 ? <EmptyState title={s.noEras} /> : (
          <CardGrid equal>
            {eras.map((e) => <li key={e.slug}><EraCard era={e} count={counts[e.slug] ?? 0} locale={locale} s={s} /></li>)}
          </CardGrid>
        )}
      </section>

      <section id="dynasties" className="scroll-mt-24">
        <SectionHeading title={s.dynasties} icon={Hourglass} />
        <DynastiesGrid dynasties={dynasties} s={s} locale={locale} art />
      </section>

      <section id="people" className="scroll-mt-24">
        <SectionHeading title={s.people} icon={UsersRound} />
        <FilterChips label={s.category} items={chips} active={category ?? "all"} />
        <PeopleGrid people={people.slice(0, PREVIEW)} s={s} locale={locale} art />
        {people.length > PREVIEW && <ViewAll href={category ? `/people?category=${category}` : "/people"} label={s.viewAll(people.length)} line />}
      </section>

      <section id="events" className="scroll-mt-24">
        <SectionHeading title={s.events} icon={ScrollText} />
        <EventsGrid events={events.slice(0, PREVIEW)} s={s} locale={locale} art />
        {events.length > PREVIEW && <ViewAll href="/events" label={s.viewAll(events.length)} />}
      </section>

      {books.length > 0 && (
        <div className="mt-6">
          <EntryCard href="/books" title={bs.books} hint={bs.exploreHint} cta={bs.openBooks} icon={BookOpen} wide />
        </div>
      )}

      <div className="mt-4 grid gap-4 max-sm:mt-2 max-sm:gap-2 md:grid-cols-3">
        <EntryCard href="/timeline" title={s.timeline} hint={s.timelineHint} cta={s.openTimelineCta} icon={Waypoints} />
        <EntryCard href="/glossary" title={s.glossary} hint={s.glossaryHint} cta={s.openGlossary} icon={Library} />
        {flags.featureMaps && <EntryCard href="/maps" title={s.openMaps} hint={s.mapsHint} cta={s.openMapsCta} icon={MapPinned} />}
      </div>
    </div>
  );
}
