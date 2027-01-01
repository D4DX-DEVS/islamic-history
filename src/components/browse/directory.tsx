import { Crown, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { tr, type Dynasty, type HistEvent, type Person } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { cn } from "@/lib/utils";
import { CardGrid } from "./era-card";
import { EventIcon, IconTile, PersonPicture } from "./explore-art";
import { FeatureArt } from "@/components/home/art";
import { yearRange } from "./format";

// `art` (Explore): a small decorative picture on every card.
export function PeopleGrid({ people, s, locale, art = false }: { people: Person[]; s: BrowseStrings; locale: Locale; art?: boolean }) {
  if (!people.length) return <EmptyState title={s.noPeople} />;
  return (
    <CardGrid equal>
      {people.map((p, i) => (
        <li key={p.slug}>
          <EntityCard href={`/people/${p.slug}`} tag={s.cat[p.category]} title={tr(p.name, locale)} meta={tr(p.role, locale)} sub={yearRange(undefined, p.deathHijri, s.hijriUnit) ?? undefined} demo={p.demo} art={art && <PersonPicture category={p.category} i={i} />} />
        </li>
      ))}
    </CardGrid>
  );
}

export function EventsGrid({ events, s, locale, art = false }: { events: HistEvent[]; s: BrowseStrings; locale: Locale; art?: boolean }) {
  if (!events.length) return <EmptyState title={s.noEvents} />;
  return (
    <CardGrid equal>
      {events.map((e) => (
        <li key={e.slug}>
          <EntityCard
            href={`/events/${e.slug}`}
            title={tr(e.name, locale)}
            meta={[e.yearHijri != null && `${e.yearHijri} ${s.hijriUnit}`, e.yearGreg != null && `${e.yearGreg} ${s.gregUnit}`].filter(Boolean).join(" / ")}
            art={art && <EventIcon slug={e.slug} />}
          />
        </li>
      ))}
    </CardGrid>
  );
}

export function DynastiesGrid({ dynasties, s, locale, art = false }: { dynasties: Dynasty[]; s: BrowseStrings; locale: Locale; art?: boolean }) {
  if (!dynasties.length) return <EmptyState title={s.noDynasties} />;
  return (
    <CardGrid>
      {dynasties.map((d) => (
        <li key={d.slug}>
          <EntityCard href={`/dynasties/${d.slug}`} title={tr(d.name, locale)} meta={yearRange(d.startHijri, d.endHijri, s.hijriUnit) ?? undefined} sub={d.capital} art={art && <IconTile icon={Crown} />} />
        </li>
      ))}
    </CardGrid>
  );
}

// Explore's links to other sections. `wide` (Books): round icon, and an open book at the end.
export function EntryCard({ href, title, hint, cta, icon: Icon, wide = false }: { href: string; title: string; hint: string; cta: string; icon: LucideIcon; wide?: boolean }) {
  return (
    <Link href={href} className={cn("relative flex h-full items-center gap-5 overflow-hidden rounded-2xl border border-cream-300 bg-cream-50 px-5 py-4 text-sm leading-relaxed shadow-[0_2px_8px_rgba(58,34,20,.07)] hover:shadow-[0_12px_30px_rgba(58,34,20,.18)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber max-sm:gap-3 max-sm:px-3.5 max-sm:py-3 max-sm:text-[13px]", wide && "bg-gradient-to-r from-amber-pale/30 to-amber-pale/60 sm:pe-64 sm:ps-8")}>
      {wide ? <span aria-hidden data-deco className="grid size-16 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8f5410] to-[#3a2214] text-amber-soft max-sm:size-11"><Icon size={30} strokeWidth={1.7} className="max-sm:size-5" /></span> : <IconTile icon={Icon} large />}
      <span className="min-w-0">
        <b className={cn("block font-head leading-snug text-[color:var(--heading)]", wide ? "text-[22px] max-sm:text-base" : "text-lg max-sm:text-[15px]")}>{title}</b>
        <span className="block text-brown-600">{hint}</span>
        <span className="font-semibold text-brown-500">{cta}</span>
      </span>
      {wide && <FeatureArt name="quran" className="absolute -bottom-3 end-10 hidden h-[118px] sm:block" />}
    </Link>
  );
}
