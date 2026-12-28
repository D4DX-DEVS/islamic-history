import Link from "next/link";
import { getFlags } from "@/lib/flags";
import {
  BookA, BookOpen, CalendarDays, Headphones, History, Landmark, Map as MapIcon, MoonStar, Scale, ScrollText, Swords, Telescope, Users, type LucideIcon,
} from "lucide-react";
import { Card, CardHover } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { DemoBadge } from "@/components/content/demo-badge";
import { EntityCard } from "@/components/content/entity-card";
import { tr, type LearningPath, type Person, type PersonCategory, type TimelineItem } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { CardGrid } from "@/components/browse/era-card";

// "See all" link shown at the right of each home section heading (labels already carry their own arrow).
export const SeeAll = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link
    href={href}
    className="inline-flex min-h-11 items-center rounded-full border border-cream-400 bg-cream-50 px-5 text-sm font-bold text-[#5A1E14] shadow-[0_3px_10px_rgba(58,34,20,.08)] transition-colors hover:border-brown-500 hover:bg-cream-200 hover:text-brown focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
  >
    {children}
  </Link>
);

/** Home section: consistent top spacing and heading (title, "see all" pill on the right). */
export function HomeSection({ id, title, action, children, className }: { id: string; title: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={className ?? "mt-9"}>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id={id} className="font-head text-[color:var(--heading)] text-[22px] font-bold leading-tight sm:text-2xl">{title}</h2>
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

const PERSON_ICON: Record<PersonCategory, LucideIcon> = {
  PROPHET: MoonStar, SAHABA: Users, AHL_BAYT: Users, CALIPH: Scale, SCHOLAR: ScrollText, RULER: Swords, SCIENTIST: Telescope, KERALA_FIGURE: Landmark, OTHER: BookOpen,
};

/** Compact person card: icon for the person's category, name, role. */
function PersonRow({ p, locale }: { p: Person; locale: Locale }) {
  const Icon = PERSON_ICON[p.category] ?? BookOpen;
  return (
    <Link href={`/people/${p.slug}`} className="block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="flex h-full min-h-[5.25rem] items-center gap-4 px-5 py-3 shadow-[0_4px_14px_rgba(58,34,20,.06)]">
        <Icon aria-hidden size={34} strokeWidth={1.4} className="shrink-0 text-[#C4741A]" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex flex-wrap items-center gap-2 font-head text-[17px] font-bold leading-snug">{tr(p.name, locale)}{p.demo && <DemoBadge />}</span>
          <span className="text-[13px] leading-snug text-brown-600">{tr(p.role, locale)}</span>
        </span>
      </CardHover>
    </Link>
  );
}

export function PeopleSection({ people, s, locale }: { people: Person[]; s: BrowseStrings; locale: Locale }) {
  if (!people.length) return null;
  return (
    <HomeSection id="home-people" title={s.popularPeople} action={<SeeAll href="/people">{s.allPeople}</SeeAll>}>
      <CardGrid>
        {people.map((p) => (
          <li key={p.slug}><PersonRow p={p} locale={locale} /></li>
        ))}
      </CardGrid>
    </HomeSection>
  );
}

export function TimelinePreview({ items, s, locale }: { items: TimelineItem[]; s: BrowseStrings; locale: Locale }) {
  return (
    <HomeSection id="home-timeline" title={s.timelinePreview} action={<SeeAll href="/timeline">{s.openTimeline}</SeeAll>}>
      {items.length === 0 ? <EmptyState title={s.noEvents} /> : (
        <Card className="px-5 py-4 shadow-[0_4px_14px_rgba(58,34,20,.06)] sm:px-10">
          {/* Vertical line with an amber dot per entry. */}
          <ol className="relative m-0 list-none p-0 before:absolute before:bottom-5 before:start-[6px] before:top-5 before:w-0.5 before:bg-amber/60">
            {items.map((i) => (
              <li key={i.slug} className="relative ps-8">
                <span aria-hidden className="absolute start-0 top-[15px] size-3.5 rounded-full border-[3px] border-amber bg-cream-50" />
                <Link href={i.href} className="flex min-h-11 flex-wrap items-center gap-x-3 rounded-lg py-1 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
                  <b className="min-w-20 text-[#A3480F]">{[i.yearHijri != null && `${i.yearHijri} ${s.hijriUnit}`, i.yearGreg != null && `${i.yearGreg} ${s.gregUnit}`].filter(Boolean).join(" / ")}</b>
                  <span>{tr(i.name, locale)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}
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
    <Card className="mt-6 flex items-center gap-4 px-5 py-4 shadow-[0_4px_14px_rgba(58,34,20,.06)]">
      <IconTile icon={Headphones} />
      <div>
        <h2 className="font-head text-lg font-bold">{s.audio}</h2>
        <p className="text-sm text-brown-600">{count > 0 ? `${s.audioWith}: ${count}` : s.audioNone}</p>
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
    <nav aria-label={s.quickAccess} className="relative mt-2 xl:-me-40">
      <ul className="flex list-none flex-wrap gap-2 p-0">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-soft/45 bg-[#4A2415]/55 px-3 text-sm font-semibold text-cream backdrop-blur-sm transition-colors hover:border-amber-soft/60 hover:bg-cream/20 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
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
