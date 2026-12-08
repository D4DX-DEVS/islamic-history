import Link from "next/link";
import { getFlags } from "@/lib/flags";
import { BookA, CalendarDays, Headphones, History, Map as MapIcon, Users, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EntityCard } from "@/components/content/entity-card";
import { tr, type LearningPath, type Person, type TimelineItem } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { CardGrid } from "@/components/browse/era-card";

// "See all" link shown at the right of each home section heading (labels already carry their own arrow).
export const SeeAll = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link
    href={href}
    className="inline-flex min-h-11 items-center rounded-full border border-cream-400 bg-cream-50 px-4 text-sm font-semibold text-brown-500 transition-colors hover:border-brown-500 hover:bg-cream-200 hover:text-brown focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
  >
    {children}
  </Link>
);

/** Home section: consistent top spacing and heading (short amber bar, title, "see all" on the right). */
export function HomeSection({ id, title, action, children, className }: { id: string; title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={className ?? "mt-14 sm:mt-16"}>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span aria-hidden className="mb-2.5 block h-1 w-10 rounded-full bg-amber" />
          <h2 id={id} className="font-head text-[26px] leading-tight text-brown sm:text-[30px]">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Small rounded icon tile used in panel headings. */
export const IconTile = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber/15 text-brown-500">
    <Icon size={20} strokeWidth={1.9} />
  </span>
);

export function PeopleSection({ people, s, locale }: { people: Person[]; s: BrowseStrings; locale: Locale }) {
  if (!people.length) return null;
  return (
    <HomeSection id="home-people" title={s.popularPeople} action={<SeeAll href="/people">{s.allPeople}</SeeAll>}>
      <CardGrid>
        {people.map((p) => (
          <li key={p.slug}><EntityCard href={`/people/${p.slug}`} title={tr(p.name, locale)} meta={tr(p.role, locale)} demo /></li>
        ))}
      </CardGrid>
    </HomeSection>
  );
}

export function TimelinePreview({ items, s, locale }: { items: TimelineItem[]; s: BrowseStrings; locale: Locale }) {
  return (
    <HomeSection id="home-timeline" title={s.timelinePreview} action={<SeeAll href="/timeline">{s.openTimeline}</SeeAll>}>
      <Card className="p-5 sm:p-7">
        {/* Vertical line with an amber dot per entry. */}
        <ol className="relative m-0 list-none space-y-1 p-0 before:absolute before:bottom-4 before:start-[7px] before:top-4 before:w-0.5 before:bg-cream-400">
          {items.map((i) => (
            <li key={i.slug} className="relative ps-8">
              <span aria-hidden className="absolute start-0 top-[15px] size-4 rounded-full border-[3px] border-amber bg-cream-50" />
              <Link href={i.href} className="flex min-h-11 flex-wrap items-baseline gap-x-3 rounded-lg py-1.5 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
                <b className="text-brown-500">{[i.yearHijri != null && `${i.yearHijri} ${s.hijriUnit}`, i.yearGreg != null && `${i.yearGreg} ${s.gregUnit}`].filter(Boolean).join(" / ")}</b>
                <span>{tr(i.name, locale)}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Card>
    </HomeSection>
  );
}

export function PathsSection({ paths, s, locale }: { paths: LearningPath[]; s: BrowseStrings; locale: Locale }) {
  if (!paths.length) return null;
  return (
    <HomeSection id="home-paths" title={s.paths} action={<SeeAll href="/paths">{s.allPaths}</SeeAll>}>
      <CardGrid cols={2}>
        {paths.map((p) => (
          <li key={p.slug}><EntityCard href={`/paths/${p.slug}`} title={tr(p.title, locale)} meta={`${p.itemCount} ${s.items}`} sub={tr(p.description, locale)} /></li>
        ))}
      </CardGrid>
    </HomeSection>
  );
}

export function AudioNote({ count, s }: { count: number; s: BrowseStrings }) {
  return (
    <Card className="mt-14 flex items-start gap-4 p-5 sm:mt-16 sm:p-6">
      <IconTile icon={Headphones} />
      <div>
        <h2 className="font-head text-xl">{s.audio}</h2>
        <p className="text-brown-600">{count > 0 ? `${s.audioWith}: ${count}` : s.audioNone}</p>
      </div>
    </Card>
  );
}

export async function QuickAccess({ s }: { s: BrowseStrings }) {
  const flags = await getFlags();
  const items: { href: string; label: string; icon: LucideIcon }[] = [
    { href: "/timeline", label: s.timeline, icon: History },
    { href: "/people", label: s.people, icon: Users },
    ...(flags.featureMaps ? [{ href: "/maps", label: s.maps, icon: MapIcon }] : []),
    { href: "/glossary", label: s.glossary, icon: BookA },
    { href: "/calendar", label: s.calendar, icon: CalendarDays },
  ];
  return (
    <nav aria-label={s.quickAccess} className="mt-5">
      <ul className="flex list-none flex-wrap gap-2 p-0">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cream/25 bg-cream/10 px-3.5 font-bold text-cream transition-colors hover:border-amber-soft/60 hover:bg-cream/20 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
            >
              <Icon size={18} strokeWidth={1.9} aria-hidden className="text-amber-soft" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
