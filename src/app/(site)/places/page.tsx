import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { listPlaces } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "സ്ഥലങ്ങൾ", description: "ഇസ്‌ലാമിക ചരിത്രത്തിലെ നഗരങ്ങളും പ്രദേശങ്ങളും." };

export default async function PlacesPage() {
  const { locale } = await getMessages();
  const s = S[locale];
  const places = await listPlaces();
  return (
    <>
      <PageHero title={s.places.title} subtitle={s.places.sub} />
      {places.length === 0 ? <div className="mt-6"><EmptyState title={s.none.places} /></div> : (
        <ul className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {places.map((p) => (
            <li key={p.slug}><EntityCard href={`/places/${p.slug}`} tag={p.region} title={tr(p.name, locale)} meta={p.nameAr} demo={p.demo} /></li>
          ))}
        </ul>
      )}
      {places.some((p) => p.demo) && <p className="mt-8 text-xs text-brown-600">{s.demoNote}</p>}
    </>
  );
}
