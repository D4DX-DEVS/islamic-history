import Link from "next/link";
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

/** Published-article count per era. listEras() already counts them in one grouped query (same PUBLISHED filter), so this
 * no longer loads every full article of every era just to count it. */
export function eraCounts(eras: Era[]): Record<string, number> {
  return Object.fromEntries(eras.map((e) => [e.slug, e.articleCount]));
}

export const CardGrid = ({ children, cols = 3 }: { children: React.ReactNode; cols?: 2 | 3 }) => (
  <ul className={`grid list-none gap-4 p-0 sm:grid-cols-2 ${cols === 3 ? "lg:grid-cols-3" : ""}`}>{children}</ul>
);
