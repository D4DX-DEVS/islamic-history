import type { Metadata } from "next";
import Link from "next/link";
import { CalendarRange, Search, TrendingUp } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { SS } from "@/i18n/strings-search";
import { listEras } from "@/lib/content/repo";
import { browseByFilters, runSearch } from "@/lib/search/service";
import { yearLabel } from "@/lib/search/year";
import { logSearch } from "@/server/actions/search-log";
import { getPopularSearches } from "@/server/actions/search";
import { Card } from "@/components/ui/card";
import { SearchFilters } from "@/components/search/search-filters";
import { ResultGroups } from "@/components/search/result-groups";
import { RecentSearches } from "@/components/search/recent-searches";
import { parseSearchParams } from "@/components/search/group";

export const metadata: Metadata = { title: "തിരയുക" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await getMessages();
  const t = SS[locale];
  const s = { ...S[locale].search, hint: t.hint, yearPending: t.yearNote };
  const eras = await listEras();
  const { q, kind, eras: selectedEras, length, browse } = parseSearchParams(await searchParams, eras.map((e) => e.slug));
  const filters = { kind, eraSlugs: selectedEras, length };
  const outcome = q ? await runSearch(q, filters) : { results: browse ? await browseByFilters(filters) : [], year: undefined, didYouMean: undefined };
  const { results, year, didYouMean } = outcome;
  if (q) await logSearch(q, results.length); // FR-101: zero-result searches are logged too
  const popular = await getPopularSearches();
  const suggestHref = didYouMean ? `/search?${new URLSearchParams({ q: didYouMean, ...(kind !== "all" ? { kind } : {}) }).toString()}` : "";

  // Results go right under the search box and only when there are results; with none, only a "did you mean" hint (if any) shows.
  const resultsNode = results.length ? (
    <section className="mt-2" aria-live="polite">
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
        {s.count(results.length)}{q && <> <span className="font-normal text-brown-600">{s.resultsFor(q)}</span></>}
      </p>
      <ResultGroups results={results} s={s} locale={locale} eras={eras} moreLabel={browse ? t.seeAll : undefined} />
    </section>
  ) : didYouMean ? (
    <p className="text-lg" aria-live="polite">
      {t.didYouMean}: <Link href={suggestHref} className="font-bold text-brown underline underline-offset-4">{didYouMean}</Link>?
    </p>
  ) : browse ? (
    <p className="font-semibold" aria-live="polite">{s.emptyTitle}</p>
  ) : null;

  return (
    <div className="pb-4 sm:pb-16">
      <h1 className="mb-3 flex items-center gap-2.5 font-head font-bold text-[color:var(--heading)] text-[clamp(20px,5.6vw,25px)] sm:mb-5 sm:gap-4 sm:text-4xl"><Search aria-hidden data-deco strokeWidth={2} className="size-6 shrink-0 sm:size-12" />{s.title}</h1>
      <SearchFilters s={s} locale={locale} eras={eras} q={q} kind={kind} selectedEras={selectedEras} length={length} results={resultsNode} />

      <div className={`mt-5 grid gap-3 sm:mt-8 sm:gap-5 ${popular.length > 0 ? "md:grid-cols-2" : ""}`}>
        <Card className="min-w-0 rounded-2xl border-cream-400 bg-amber-pale/15 p-5 max-sm:p-3.5">
          <RecentSearches current={q} title={t.recent} empty={t.recentEmpty} clearLabel={t.recentClear} />
        </Card>
        {popular.length > 0 && (
          <Card className="min-w-0 rounded-2xl border-cream-400 bg-amber-pale/15 p-5 max-sm:p-3.5">
            <div className="flex items-center gap-5 max-sm:items-start max-sm:gap-3">
            <span aria-hidden data-deco className="grid size-16 shrink-0 place-items-center rounded-3xl bg-amber-pale/60 text-brown max-sm:size-11 max-sm:rounded-2xl"><TrendingUp strokeWidth={1.7} className="size-9 max-sm:size-6" /></span>
            <div className="min-w-0 flex-1">
            <h2 className="mb-2 font-head font-bold text-[color:var(--heading)] text-xl max-sm:mb-1 max-sm:text-[15px]">{t.popular}</h2>
            <ul className="chip-row gap-2 max-sm:-me-3.5 max-sm:pe-3.5">
              {popular.map((p) => (
                <li key={p}>
                  <Link href={`/search?q=${encodeURIComponent(p)}`} className="inline-flex min-h-11 items-center rounded-full border border-cream-400 bg-cream-50 px-4 text-[15px] max-sm:min-h-9 max-sm:px-3.5 max-sm:text-[13px] hover:bg-cream-200">{p}</Link>
                </li>
              ))}
            </ul>
            </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
