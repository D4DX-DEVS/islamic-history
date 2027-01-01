import { FileText } from "lucide-react";
import Link from "next/link";
import { CardHover } from "@/components/ui/card";
import { tr, type Era } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { EraArt } from "@/components/home/art";
import { EraPicture } from "./explore-art";
import { eraDates } from "./format";

// Era card with a computed article count (Era.articleCount in fixtures is not maintained, so callers pass the real count).
export function EraCard({ era, count, locale, s }: { era: Era; count: number; locale: Locale; s: BrowseStrings }) {
  const d = eraDates(era, s.hijriUnit, s.gregUnit);
  const other = locale === "ml" ? era.name.en : era.name.ml;
  return (
    <Link href={`/eras/${era.slug}`} className="block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="flex h-full items-center gap-3 rounded-2xl p-2.5 xl:pe-1.5 shadow-[0_2px_8px_rgba(58,34,20,.07)] max-sm:flex-col max-sm:items-stretch max-sm:gap-1.5 max-sm:rounded-xl max-sm:p-1.5">
        <EraPicture slug={era.slug} className="size-24 shrink-0 rounded-xl max-sm:aspect-square max-sm:h-auto max-sm:w-full max-sm:rounded-lg" />
        <span className="flex min-w-0 flex-1 flex-col items-start [overflow-wrap:anywhere] xl:relative max-sm:px-0.5">
          <span className="rounded-full bg-[#f8cd78] px-2.5 text-xs font-bold leading-5 text-[#2a1a10] max-sm:px-2 max-sm:text-[11px] max-sm:leading-4">{String(era.order).padStart(2, "0")}</span>
          <span className="mt-1 font-head text-base font-bold xl:text-[15px] leading-snug max-sm:line-clamp-2 max-sm:text-[12.5px]">{tr(era.name, locale)}</span>
          <span className="max-w-full text-[13px] leading-normal text-brown-600 max-sm:truncate max-sm:text-[11px]">{other}</span>
          <span className="max-w-full text-[13px] leading-normal text-brown-600 max-sm:truncate max-sm:text-[11px] xl:absolute xl:end-2 xl:top-0 xl:text-xs xl:leading-5">{[d.greg, d.hijri].filter(Boolean).join(" / ") || s.datesUnknown}</span>
          <span className="mt-auto flex max-w-full items-center gap-1.5 pt-1 text-sm font-semibold text-brown-500 max-sm:text-[11px]"><FileText aria-hidden data-deco size={16} className="shrink-0 max-sm:hidden" /><span className="max-sm:truncate">{count > 0 ? `${count} ${s.articles}` : s.noArticlesYet}</span></span>
        </span>
      </CardHover>
    </Link>
  );
}

// Horizontal era card (home "Featured Eras"): order number tile, then the era names and dates. A picture fades in on the right. Fixed height so every
// row lines up; long names truncate, with the full name kept in the link's title.
export function EraRow({ era, locale, s }: { era: Era; locale: Locale; s: BrowseStrings }) {
  const d = eraDates(era, s.hijriUnit, s.gregUnit);
  const name = tr(era.name, locale);
  const other = locale === "ml" ? era.name.en : era.name.ml;
  return (
    <Link href={`/eras/${era.slug}`} title={name} className="group block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="relative flex h-28 items-center gap-4 max-sm:h-full max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:p-2 overflow-hidden px-4 shadow-[0_4px_14px_rgba(58,34,20,.06)] sm:px-5">
        <EraArt slug={era.slug} className="absolute inset-y-0 end-0 h-full w-[46%] opacity-30 max-sm:bottom-auto max-sm:h-[50px] max-sm:w-full max-sm:opacity-100 max-sm:[mask-image:linear-gradient(#000_70%,transparent)] lg:opacity-100" />
        <span aria-hidden className="max-sm:hidden absolute inset-y-0 start-0 w-1 origin-center scale-y-50 bg-amber/70 transition-transform duration-300 group-hover:scale-y-100" />
        <span className="relative grid size-14 max-sm:mb-[16px] max-sm:size-[26px] max-sm:rounded-lg max-sm:text-xs shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brown-500 to-brown-800 font-head text-xl font-bold text-white shadow-[0_6px_14px_rgba(58,34,20,.3)] transition-transform duration-300 group-hover:scale-105">
          {String(era.order).padStart(2, "0")}
        </span>
        <span className="relative flex min-w-0 flex-1 flex-col max-sm:w-full lg:pe-[36%]">
          <span className="truncate font-head text-lg font-bold leading-snug max-sm:line-clamp-2 max-sm:whitespace-normal max-sm:text-[12.5px]">{name}</span>
          <span className="truncate text-[13px] text-brown-600 max-sm:text-[11px]">{other}</span>
          <span className="mt-1 truncate text-xs font-semibold max-sm:mt-0 max-sm:text-[11px] text-brown-500">{[d.greg, d.hijri].filter(Boolean).join(" / ") || s.datesUnknown}</span>
        </span>
      </CardHover>
    </Link>
  );
}

/** Published-article count per era. listEras() already counts them in one grouped query (same PUBLISHED filter), so this
 * no longer loads every full article of every era just to count it. */
export function eraCounts(eras: Era[]): Record<string, number> {
  return Object.fromEntries(eras.map((e) => [e.slug, e.articleCount]));
}

// `equal`: every row as tall as the tallest card (from two columns up; one column keeps natural heights), so all cards
// in the grid share one size. Cards must fill their cell (EntityCard does).
// Phones: three small cards per row. `strip` keeps them on one sideways-scrolling row (home); otherwise they wrap.
export const CardGrid = ({ children, cols = 3, equal = false, strip = false }: { children: React.ReactNode; cols?: 2 | 3; equal?: boolean; strip?: boolean }) => (
  <ul className={`${strip ? "card-strip sm:grid" : "grid grid-cols-3 gap-2"} list-none sm:gap-4 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : ""} ${equal ? "sm:auto-rows-fr" : ""}`}>{children}</ul>
);
