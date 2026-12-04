import Link from "next/link";
import { getFlags } from "@/lib/flags";
import { Headphones } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EntityCard } from "@/components/content/entity-card";
import { SectionHeading } from "@/components/site/page-hero";
import { tr, type LearningPath, type Person, type TimelineItem } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { CardGrid } from "@/components/browse/era-card";

export const SeeAll = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-brown-500 underline underline-offset-4">{children}</Link>
);

export function PeopleSection({ people, s, locale }: { people: Person[]; s: BrowseStrings; locale: Locale }) {
  if (!people.length) return null;
  return (
    <section aria-labelledby="home-people">
      <SectionHeading title={s.popularPeople} action={<SeeAll href="/people">{s.allPeople}</SeeAll>} />
      <span id="home-people" className="sr-only">{s.popularPeople}</span>
      <CardGrid>
        {people.map((p) => (
          <li key={p.slug}><EntityCard href={`/people/${p.slug}`} title={tr(p.name, locale)} meta={tr(p.role, locale)} demo /></li>
        ))}
      </CardGrid>
    </section>
  );
}

export function TimelinePreview({ items, s, locale }: { items: TimelineItem[]; s: BrowseStrings; locale: Locale }) {
  return (
    <section>
      <SectionHeading title={s.timelinePreview} action={<SeeAll href="/timeline">{s.openTimeline}</SeeAll>} />
      <ol className="m-0 list-none space-y-2 border-s-2 border-cream-400 p-0 ps-4">
        {items.map((i) => (
          <li key={i.slug}>
            <Link href={i.href} className="flex min-h-11 flex-wrap items-baseline gap-x-3 py-1 hover:underline">
              <b className="text-brown-500">{[i.yearHijri != null && `${i.yearHijri} ${s.hijriUnit}`, i.yearGreg != null && `${i.yearGreg} ${s.gregUnit}`].filter(Boolean).join(" / ")}</b>
              <span>{tr(i.name, locale)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PathsSection({ paths, s, locale }: { paths: LearningPath[]; s: BrowseStrings; locale: Locale }) {
  if (!paths.length) return null;
  return (
    <section>
      <SectionHeading title={s.paths} action={<SeeAll href="/paths">{s.allPaths}</SeeAll>} />
      <CardGrid cols={2}>
        {paths.map((p) => (
          <li key={p.slug}><EntityCard href={`/paths/${p.slug}`} title={tr(p.title, locale)} meta={`${p.itemCount} ${s.items}`} sub={tr(p.description, locale)} /></li>
        ))}
      </CardGrid>
    </section>
  );
}

export function AudioNote({ count, s }: { count: number; s: BrowseStrings }) {
  return (
    <Card className="mt-11 flex items-start gap-3 p-5">
      <Headphones size={24} className="mt-1 shrink-0 text-brown-500" aria-hidden />
      <div>
        <h2 className="font-head text-xl">{s.audio}</h2>
        <p className="text-brown-600">{count > 0 ? `${s.audioWith}: ${count}` : s.audioNone}</p>
      </div>
    </Card>
  );
}

export async function QuickAccess({ s }: { s: BrowseStrings }) {
  const flags = await getFlags();
  const items = [
    { href: "/timeline", label: s.timeline },
    { href: "/people", label: s.people },
    ...(flags.featureMaps ? [{ href: "/maps", label: s.maps }] : []),
    { href: "/glossary", label: s.glossary },
    { href: "/calendar", label: s.calendar },
  ];
  return (
    <nav aria-label={s.quickAccess} className="mt-4">
      <ul className="flex list-none flex-wrap gap-2.5 p-0">
        {items.map((i, n) => (
          <li key={i.href}>
            <Link href={i.href} className={`inline-flex min-h-11 items-center rounded-xl px-5 font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber ${n < 2 ? "bg-amber text-ink hover:brightness-95" : "border-2 border-cream-300 text-cream hover:bg-cream/10"}`}>
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
