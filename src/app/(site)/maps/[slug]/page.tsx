import type { Metadata } from "next";
import { getFlags } from "@/lib/flags";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { MapView } from "@/components/maps/map-view";
import { Section } from "@/components/entities/bits";
import { getEra, getMap } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { getMessages } from "@/i18n/server";
import { getViewerSettings } from "@/server/viewer-settings";
import { getBookCitations } from "@/lib/books/links";
import { InBooks } from "@/components/books/related-links";
import { S } from "@/i18n/strings-entities";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const [m, { locale }] = await Promise.all([getMap(slug), getMessages()]);
  return m ? { title: tr(m.name, locale), description: S[locale].maps.sub } : {};
}

export default async function MapPage({ params }: P) {
  if (!(await getFlags()).featureMaps) notFound();
  const { slug } = await params;
  const { locale } = await getMessages();
  const s = S[locale];
  const m = await getMap(slug);
  if (!m) notFound();
  const era = m.eraSlug ? await getEra(m.eraSlug) : null;
  const pins = m.pins.map((p) => ({
    lat: p.lat, lng: p.lng, label: tr(p.label, locale),
    href: p.eventSlug ? `/events/${p.eventSlug}` : p.placeSlug ? `/places/${p.placeSlug}` : undefined,
  }));
  const routes = m.routes.map((r) => ({ name: tr(r.name, locale), path: r.path }));

  return (
    <article className="pb-8">
      <Link href="/maps" className="text-sm font-semibold text-brown-500 underline">← {s.maps.back}</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-head text-[color:var(--heading)] text-3xl sm:text-[38px]">{tr(m.name, locale)}</h1>
        {era && <Badge tone="brand">{tr(era.name, locale)}</Badge>}
      </div>
      <p className="mt-3 rounded-card border border-cream-300 bg-cream-100 p-3 text-sm text-brown-600" role="note">{s.maps.honest}</p>
      <div className="mt-4">
        <MapView dataSaver={(await getViewerSettings()).dataSaver} locale={locale} center={[m.centerLat, m.centerLng]} zoom={m.zoom} pins={pins} routes={routes} label={tr(m.name, locale)} attribution={s.maps.attribution} loading={s.maps.loading} height={480} />
        <noscript><p className="mt-2 text-sm">{s.maps.noJs}</p></noscript>
      </div>
      <Section title={s.maps.pinList}>
        <ul className="grid gap-2 sm:grid-cols-2">
          {pins.map((p) => (
            <li key={p.label + p.lat} className="rounded-card border border-cream-300 bg-cream-50 p-3">
              {p.href ? <Link href={p.href} className="font-semibold underline">{p.label}</Link> : <span className="font-semibold">{p.label}</span>}
            </li>
          ))}
        </ul>
        {routes.length > 0 && (
          <>
            <h3 className="mb-2 mt-6 font-head text-[color:var(--heading)] text-xl">{s.maps.routes}</h3>
            <ul className="list-disc pl-6">{routes.map((r) => <li key={r.name}>{r.name}</li>)}</ul>
          </>
        )}
      </Section>
      <InBooks items={await getBookCitations("map", slug)} locale={locale} />
    </article>
  );
}
