import Link from "next/link";
import type { TimelineItem } from "@/lib/content/types";
import { tr } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import { S } from "@/i18n/strings-entities";
import { yearLabel } from "@/components/entities/bits";

/** Mobile: vertical list. md+: horizontally scrollable track. Same markup, no JS. */
export function TimelineTrack({ items, locale, eraNames }: { items: TimelineItem[]; locale: Locale; eraNames: Record<string, string> }) {
  const s = S[locale];
  return (
    <div className="md:overflow-x-auto md:pb-4" tabIndex={0} role="region" aria-label={s.timeline.scrollHint}>
      <ol className="relative flex flex-col gap-4 border-l-4 border-amber pl-5 md:min-w-max md:flex-row md:gap-6 md:border-l-0 md:border-t-4 md:pl-0 md:pt-6">
        {items.map((e) => (
          <li key={e.slug} className="relative md:w-[260px] md:shrink-0">
            <span aria-hidden className="absolute -left-[31px] top-5 h-4 w-4 rounded-full border-4 border-brown bg-amber md:-top-[34px] md:left-4" />
            <Link href={e.href} className="block rounded-card border border-cream-300 bg-cream-50 p-4 transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(58,34,20,.18)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
              <span className="text-sm font-bold text-brown-500">{yearLabel(locale, e.yearHijri, e.yearGreg) ?? s.timeline.yearUnknown}</span>
              <span className="mt-1 block font-head text-[20px] font-bold leading-snug">{tr(e.name, locale)}</span>
              <span className="mt-1 block text-[13px] text-brown-600">
                {s.events.types[e.type]} · {eraNames[e.eraSlug] ?? e.eraSlug}{e.region ? ` · ${e.region}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
