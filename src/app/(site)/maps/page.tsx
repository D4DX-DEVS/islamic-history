import type { Metadata } from "next";
import { getFlags } from "@/lib/flags";
import { notFound } from "next/navigation";
import { PageHero } from "@/components/site/page-hero";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { getEra, listMaps } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "ഭൂപടങ്ങൾ", description: "ചരിത്ര സ്ഥലങ്ങളും സംഭവങ്ങളും ഭൂപടത്തിൽ." };

export default async function MapsPage() {
  if (!(await getFlags()).featureMaps) notFound();
  const { locale } = await getMessages();
  const s = S[locale];
  const maps = await listMaps();
  const eras = await Promise.all(maps.map((m) => (m.eraSlug ? getEra(m.eraSlug) : null)));
  return (
    <>
      <PageHero title={s.maps.title} subtitle={s.maps.sub} />
      <p className="mt-4 rounded-card border border-cream-300 bg-cream-100 p-3 text-sm text-brown-600" role="note">{s.maps.honest}</p>
      {maps.length === 0 ? <div className="mt-6"><EmptyState title={s.none.maps} /></div> : (
        <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {maps.map((m, i) => (
            <li key={m.slug}><EntityCard href={`/maps/${m.slug}`} tag={eras[i] ? tr(eras[i]!.name, locale) : undefined} title={tr(m.name, locale)} meta={`${m.pins.length} ${s.maps.pins}`} /></li>
          ))}
        </ul>
      )}
    </>
  );
}
