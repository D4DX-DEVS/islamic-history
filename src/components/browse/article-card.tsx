import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import { EntityCard } from "@/components/content/entity-card";
import { DemoBadge } from "@/components/content/demo-badge";
import { CardHover } from "@/components/ui/card";
import { tr, type Article } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";

export function ArticleCard({ a, locale, s, tag, titleOnly = false }: { a: Article; locale: Locale; s: BrowseStrings; tag?: string; titleOnly?: boolean }) {
  if (titleOnly) return <ArticleTitleCard a={a} locale={locale} />;
  return <EntityCard href={`/articles/${a.slug}`} tag={tag} title={tr(a.title, locale)} meta={`${a.readingMinutes} ${s.minRead}`} sub={tr(a.summary, locale)} demo={a.demo} />;
}

// Name-only card (home "Recently published"): every card the same height, title clamped to three lines, DEMO badge
// pinned to the corner so it never changes the card's size. Hover lifts the card, grows the amber edge and nudges
// the arrow.
function ArticleTitleCard({ a, locale }: { a: Article; locale: Locale }) {
  return (
    <Link href={`/articles/${a.slug}`} className="group block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="relative flex h-28 items-center gap-3.5 max-sm:h-full max-sm:flex-col max-sm:items-start max-sm:gap-1.5 max-sm:p-2 overflow-hidden px-4 shadow-[0_4px_14px_rgba(58,34,20,.06)]">
        <span aria-hidden className="max-sm:hidden absolute inset-y-0 start-0 w-1 origin-center scale-y-50 bg-amber/70 transition-transform duration-300 group-hover:scale-y-100" />
        <span aria-hidden className="grid size-11 max-sm:size-7 max-sm:rounded-lg shrink-0 place-items-center rounded-xl bg-amber/15 text-brown-500 transition-colors duration-300 group-hover:bg-amber/25">
          <BookOpen size={20} strokeWidth={1.8} className="max-sm:size-4" />
        </span>
        <span className="line-clamp-3 flex-1 max-sm:line-clamp-2 max-sm:w-full max-sm:flex-none font-head text-[15.5px] font-bold leading-snug max-sm:text-[12.5px] max-sm:leading-snug">{tr(a.title, locale)}</span>
        <ArrowRight aria-hidden size={18} className="shrink-0 max-sm:hidden text-brown-500/60 transition-transform duration-300 group-hover:translate-x-1 group-hover:text-brown-500 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
        {a.demo && <span className="absolute end-2 top-2"><DemoBadge /></span>}
      </CardHover>
    </Link>
  );
}
