import Link from "next/link";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { tr, type Dynasty, type HistEvent, type Person } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { CardGrid } from "./era-card";
import { yearRange } from "./format";

export function PeopleGrid({ people, s, locale }: { people: Person[]; s: BrowseStrings; locale: Locale }) {
  if (!people.length) return <EmptyState title={s.noPeople} />;
  return (
    <CardGrid equal>
      {people.map((p) => (
        <li key={p.slug}>
          <EntityCard href={`/people/${p.slug}`} tag={s.cat[p.category]} title={tr(p.name, locale)} meta={tr(p.role, locale)} sub={yearRange(undefined, p.deathHijri, s.hijriUnit) ?? undefined} demo={p.demo} />
        </li>
      ))}
    </CardGrid>
  );
}

export function EventsGrid({ events, s, locale }: { events: HistEvent[]; s: BrowseStrings; locale: Locale }) {
  if (!events.length) return <EmptyState title={s.noEvents} />;
  return (
    <CardGrid equal>
      {events.map((e) => (
        <li key={e.slug}>
          <EntityCard
            href={`/events/${e.slug}`}
            title={tr(e.name, locale)}
            meta={[e.yearHijri != null && `${e.yearHijri} ${s.hijriUnit}`, e.yearGreg != null && `${e.yearGreg} ${s.gregUnit}`].filter(Boolean).join(" / ")}
          />
        </li>
      ))}
    </CardGrid>
  );
}

export function DynastiesGrid({ dynasties, s, locale }: { dynasties: Dynasty[]; s: BrowseStrings; locale: Locale }) {
  if (!dynasties.length) return <EmptyState title={s.noDynasties} />;
  return (
    <CardGrid>
      {dynasties.map((d) => (
        <li key={d.slug}>
          <EntityCard href={`/dynasties/${d.slug}`} title={tr(d.name, locale)} meta={yearRange(d.startHijri, d.endHijri, s.hijriUnit) ?? undefined} sub={d.capital} />
        </li>
      ))}
    </CardGrid>
  );
}

export function EntryCard({ href, title, hint, cta }: { href: string; title: string; hint: string; cta: string }) {
  return (
    <Link href={href} className="block rounded-card border border-cream-300 bg-cream-50 p-5 hover:shadow-[0_12px_30px_rgba(58,34,20,.18)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <b className="font-head text-xl">{title}</b>
      <p className="text-brown-600">{hint}</p>
      <span className="font-semibold text-brown-500">{cta}</span>
    </Link>
  );
}
