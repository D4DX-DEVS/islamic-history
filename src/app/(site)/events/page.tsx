import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { yearLabel } from "@/components/entities/bits";
import { listEvents } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "സംഭവങ്ങൾ", description: "ഹിജ്റ, ഗ്രിഗോറിയൻ തീയതികളോടെ ഇസ്‌ലാമിക ചരിത്രത്തിലെ പ്രധാന സംഭവങ്ങൾ." };

export default async function EventsPage() {
  const { locale } = await getMessages();
  const s = S[locale];
  const events = (await listEvents()).sort((a, b) => (a.yearHijri ?? 1e9) - (b.yearHijri ?? 1e9));
  return (
    <div className="[--card-title:18px]">
      <PageHero title={s.events.title} subtitle={s.events.sub} ruled />
      {events.length === 0 ? <div className="mt-6"><EmptyState title={s.none.events} /></div> : (
        <ul className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {events.map((e) => (
            <li key={e.slug}>
              <EntityCard href={`/events/${e.slug}`} tag={s.events.types[e.type]} title={tr(e.name, locale)} meta={yearLabel(locale, e.yearHijri, e.yearGreg) ?? s.timeline.yearUnknown} demo={e.demo} />
            </li>
          ))}
        </ul>
      )}
      {events.some((e) => e.demo) && <p className="mt-8 text-xs text-brown-600">{s.demoNote}</p>}
    </div>
  );
}
