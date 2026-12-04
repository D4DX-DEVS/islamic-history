import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { SS } from "@/i18n/strings-search";
import { listEras } from "@/lib/content/repo";
import { runSearch } from "@/lib/search/service";
import { yearLabel } from "@/lib/search/year";
import { logSearch } from "@/server/actions/search-log";
import { getPopularSearches } from "@/server/actions/search";
import { EmptyState } from "@/components/ui/states";
import { Card } from "@/components/ui/card";
import { SearchFilters } from "@/components/search/search-filters";
import { ResultGroups } from "@/components/search/result-groups";
import { RecentSearches } from "@/components/search/recent-searches";
import { parseSearchParams } from "@/components/search/group";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await getMessages();
  const t = SS[locale];
  const s = { ...S[locale].search, hint: t.hint, yearPending: t.yearNote };
  const eras = await listEras();
  const { q, kind, eras: selectedEras, length } = parseSearchParams(await searchParams, eras.map((e) => e.slug));
  const outcome = q ? await runSearch(q, { kind, eraSlugs: selectedEras, length }) : { results: [], year: undefined, didYouMean: undefined };
  const { results, year, didYouMean } = outcome;
  if (q) await logSearch(q, results.length); // FR-101: zero-result searches are logged too
  const popular = await getPopularSearches();
  const suggestHref = didYouMean ? `/search?${new URLSearchParams({ q: didYouMean, ...(kind !== "all" ? { kind } : {}) }).toString()}` : "";

  return (
    <div className="pb-16">
      <h1 className="mb-5 font-head text-4xl">{s.title}</h1>
      <SearchFilters s={s} locale={locale} eras={eras} q={q} kind={kind} selectedEras={selectedEras} length={length} />

      <section className="mt-10" aria-live="polite">
        {q ? (
          <>
            {year && (
              <div role="status" className="mb-4 flex items-start gap-3 rounded-card border border-amber bg-cream-200 p-4">
                <CalendarRange size={22} aria-hidden className="mt-0.5 shrink-0 text-brown" />
                <div>
                  <p className="font-bold">{t.yearBanner(yearLabel(year))}</p>
                  <p className="text-sm text-brown-600">{t.yearBannerHint(year.inferred)}</p>
                </div>
              </div>
            )}
            <p className="mb-4 font-semibold">
              {s.count(results.length)} <span className="font-normal text-brown-600">{s.resultsFor(q)}</span>
            </p>
            {results.length ? (
              <ResultGroups results={results} s={s} locale={locale} eras={eras} />
            ) : (
              <>
                {didYouMean && (
                  <p className="mb-4 text-lg">
                    {t.didYouMean}: <Link href={suggestHref} className="font-bold text-brown underline underline-offset-4">{didYouMean}</Link>?
                  </p>
                )}
                <EmptyState title={s.emptyTitle} hint={s.emptyHint} />
              </>
            )}
          </>
        ) : (
          <EmptyState title={s.startTitle} hint={s.startHint} />
        )}
      </section>

      <div className="mt-12 grid gap-5 md:grid-cols-2">
        <Card className="p-5">
          <RecentSearches current={q} title={t.recent} empty={t.recentEmpty} clearLabel={t.recentClear} />
        </Card>
        {popular.length > 0 && (
          <Card className="p-5">
            <h2 className="mb-2 font-head text-xl">{t.popular}</h2>
            <ul className="flex flex-wrap gap-2">
              {popular.map((p) => (
                <li key={p}>
                  <Link href={`/search?q=${encodeURIComponent(p)}`} className="inline-flex min-h-11 items-center rounded-full border border-cream-400 bg-cream-50 px-4 text-[15px] hover:bg-cream-200">{p}</Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
