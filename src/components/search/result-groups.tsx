import Link from "next/link";
import { Card } from "@/components/ui/card";
import { DemoBadge } from "@/components/content/demo-badge";
import { tr, type Era, type SearchResult } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { AccountStrings } from "@/i18n/strings-account";
import { groupResults } from "./group";

/** With `moreLabel`, each group first shows this many; the rest open under that label. */
const FIRST = 10;

export function ResultGroups({ results, s, locale, eras, moreLabel }: { results: SearchResult[]; s: AccountStrings["search"]; locale: Locale; eras: Era[]; moreLabel?: string }) {
  const eraName = (slug?: string) => {
    const e = eras.find((x) => x.slug === slug);
    return e ? tr(e.name, locale) : undefined;
  };
  const list = (items: SearchResult[]) => (
    <ul className="grid gap-3">
      {items.map((r) => (
        <li key={`${r.kind}-${r.slug}`}>
          <Link href={r.href} className="block rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
            <Card className="flex flex-col gap-1 p-4 transition hover:shadow-[0_12px_30px_rgba(58,34,20,.18)]">
              <span className="flex flex-wrap items-center gap-2 text-xs font-bold text-brown-500">
                {s.kindsOne[r.kind]}
                {r.demo && <DemoBadge />}
              </span>
              <span className="font-head text-xl font-bold leading-snug">{tr(r.title, locale)}</span>
              <span className="text-sm text-brown-600">
                {[r.meta ? tr(r.meta, locale) : undefined, eraName(r.eraSlug), r.minutes ? s.minutes(r.minutes) : undefined].filter(Boolean).join(" · ")}
              </span>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="flex flex-col gap-8">
      {groupResults(results).map((g) => (
        <section key={g.kind} aria-labelledby={`g-${g.kind}`}>
          <h3 id={`g-${g.kind}`} className="mb-3 font-head text-[color:var(--heading)] text-xl">
            {s.kinds[g.kind]} <span className="text-sm font-normal text-brown-600">({g.items.length})</span>
          </h3>
          {list(moreLabel ? g.items.slice(0, FIRST) : g.items)}
          {moreLabel && g.items.length > FIRST && (
            <details className="mt-3">
              <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-brown-500 underline underline-offset-4">{moreLabel} ({g.items.length})</summary>
              <div className="mt-3">{list(g.items.slice(FIRST))}</div>
            </details>
          )}
        </section>
      ))}
    </div>
  );
}
