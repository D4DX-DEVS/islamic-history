import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CardHover } from "@/components/ui/card";
import { tr, type Era } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { eraDates } from "./format";

// Era card with a computed article count (Era.articleCount in fixtures is not maintained, so callers pass the real count).
export function EraCard({ era, count, locale, s }: { era: Era; count: number; locale: Locale; s: BrowseStrings }) {
  const d = eraDates(era, s.hijriUnit, s.gregUnit);
  const other = locale === "ml" ? era.name.en : era.name.ml;
  return (
    <Link href={`/eras/${era.slug}`} className="block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="flex h-full flex-col gap-1 p-4">
        <span className="text-xs font-bold text-brown-500">{String(era.order).padStart(2, "0")}</span>
        <span className="font-head text-[21px] font-bold leading-snug">{tr(era.name, locale)}</span>
        <span className="text-[13px] text-brown-600">{other}</span>
        <span className="mt-1 text-sm text-brown-600">{[d.greg, d.hijri].filter(Boolean).join(" / ") || s.datesUnknown}</span>
        <span className="mt-auto pt-2 text-sm font-semibold text-brown-500">{count > 0 ? `${count} ${s.articles}` : s.noArticlesYet}</span>
      </CardHover>
    </Link>
  );
}

// Horizontal era card (home "Featured eras"): order number tile, names and dates in the middle, article count on the
// right. Fixed height so every row lines up; long names truncate, with the full name kept in the link's title.
export function EraRow({ era, count, locale, s }: { era: Era; count: number; locale: Locale; s: BrowseStrings }) {
  const d = eraDates(era, s.hijriUnit, s.gregUnit);
  const name = tr(era.name, locale);
  const other = locale === "ml" ? era.name.en : era.name.ml;
  return (
    <Link href={`/eras/${era.slug}`} title={name} className="group block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="relative flex h-28 items-center gap-4 overflow-hidden px-4 sm:px-5">
        <span aria-hidden className="absolute inset-y-0 start-0 w-1 origin-center scale-y-50 bg-amber/70 transition-transform duration-300 group-hover:scale-y-100" />
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brown-500 to-brown-800 font-head text-xl font-bold text-white shadow-[0_6px_14px_rgba(58,34,20,.3)] transition-transform duration-300 group-hover:scale-105">
          {String(era.order).padStart(2, "0")}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-head text-lg font-bold leading-snug">{name}</span>
          <span className="truncate text-[13px] text-brown-600">{other}</span>
          <span className="truncate text-xs text-brown-600">{[d.greg, d.hijri].filter(Boolean).join(" / ") || s.datesUnknown}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-2">
          <span className="whitespace-nowrap rounded-full bg-cream-200 px-3 py-1 text-xs font-semibold text-brown-500">{count > 0 ? `${count} ${s.articles}` : s.noArticlesYet}</span>
          <ArrowRight aria-hidden size={18} className="text-brown-500/60 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-brown-500 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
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

export const CardGrid = ({ children, cols = 3 }: { children: React.ReactNode; cols?: 2 | 3 }) => (
  <ul className={`grid list-none gap-4 p-0 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : ""}`}>{children}</ul>
);
