import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { EmptyState } from "@/components/ui/states";
import { Chip } from "@/components/entities/bits";
import { TimelineTrack } from "@/components/timeline/timeline-track";
import { getTimeline, listEras } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "Timeline · സമയരേഖ", description: "Events in Hijri year order with Hijri and Gregorian dates." };

type SP = { era?: string; type?: string; region?: string };

export default async function TimelinePage({ searchParams }: { searchParams: Promise<SP> }) {
  const { locale } = await getMessages();
  const s = S[locale];
  const sp = await searchParams;
  const [all, eras] = await Promise.all([getTimeline(), listEras()]);
  const era = eras.find((e) => e.slug === sp.era)?.slug;
  const type = all.find((e) => e.type === sp.type)?.type;
  const region = all.find((e) => e.region && e.region === sp.region)?.region;
  const items = await getTimeline({ eraSlug: era, type, region });

  const eraNames = Object.fromEntries(eras.map((e) => [e.slug, tr(e.name, locale)]));
  const types = [...new Set(all.map((e) => e.type))];
  const regions = [...new Set(all.map((e) => e.region).filter((r): r is string => !!r))];
  const eraSlugs = [...new Set(all.map((e) => e.eraSlug))];
  const href = (patch: Partial<SP>) => {
    const q = new URLSearchParams();
    const next = { era, type, region, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) q.set(k, v);
    const qs = q.toString();
    return `/timeline${qs ? `?${qs}` : ""}`;
  };
  const filtered = !!(era || type || region);

  return (
    <>
      <PageHero title={s.timeline.title} subtitle={s.timeline.sub} />
      <div className="mt-6 flex flex-col gap-4">
        <FilterRow label={s.timeline.era} all={s.all} allHref={href({ era: undefined })} active={era}
          opts={eraSlugs.map((x) => ({ key: x, label: eraNames[x] ?? x, href: href({ era: x }) }))} />
        <FilterRow label={s.timeline.type} all={s.all} allHref={href({ type: undefined })} active={type}
          opts={types.map((x) => ({ key: x, label: s.events.types[x], href: href({ type: x }) }))} />
        {regions.length > 0 && (
          <FilterRow label={s.timeline.region} all={s.all} allHref={href({ region: undefined })} active={region}
            opts={regions.map((x) => ({ key: x, label: x, href: href({ region: x }) }))} />
        )}
        {filtered && <div><Chip href="/timeline">{s.timeline.reset}</Chip></div>}
      </div>
      <p className="mt-4 text-sm text-brown-600" aria-live="polite">{items.length} / {all.length}</p>
      <div className="mt-4">
        {items.length === 0 ? <EmptyState title={s.timeline.empty} hint={s.timeline.emptyHint} />
          : <TimelineTrack items={items} locale={locale} eraNames={eraNames} />}
      </div>
      <p className="mt-6 text-xs text-brown-600">{s.demoNote}</p>
    </>
  );
}

function FilterRow({ label, all, allHref, active, opts }: { label: string; all: string; allHref: string; active?: string; opts: { key: string; label: string; href: string }[] }) {
  return (
    <nav aria-label={label}>
      <b className="mb-2 block text-sm text-brown-500">{label}</b>
      <ul className="flex flex-wrap gap-2">
        <li><Chip href={allHref} active={!active}>{all}</Chip></li>
        {opts.map((o) => <li key={o.key}><Chip href={o.href} active={active === o.key}>{o.label}</Chip></li>)}
      </ul>
    </nav>
  );
}
