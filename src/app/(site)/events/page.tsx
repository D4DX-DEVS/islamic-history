import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { yearLabel } from "@/components/entities/bits";
import { listEvents } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "Events · സംഭവങ്ങൾ", description: "Key events in Islamic history with Hijri and Gregorian dates." };

export default async function EventsPage() {
  const { locale } = await getMessages();
  const s = S[locale];
  const events = (await listEvents()).sort((a, b) => (a.yearHijri ?? 1e9) - (b.yearHijri ?? 1e9));
  return (
    <>
      <PageHero title={s.events.title} subtitle={s.events.sub} />
      {events.length === 0 ? <div className="mt-6"><EmptyState title={s.timeline.empty} /></div> : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <li key={e.slug}>
              <EntityCard href={`/events/${e.slug}`} tag={s.events.types[e.type]} title={tr(e.name, locale)} meta={yearLabel(locale, e.yearHijri, e.yearGreg) ?? s.timeline.yearUnknown} demo={e.demo} />
            </li>
          ))}
        </ul>
      )}
      {events.some((e) => e.demo) && <p className="mt-8 text-xs text-brown-600">{s.demoNote}</p>}
    </>
  );
}
