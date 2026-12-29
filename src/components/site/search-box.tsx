"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";
import { tr, type SearchResult } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import { S } from "@/i18n/strings-account";
import { SS } from "@/i18n/strings-search";

type Outcome = { go: string; total: number } | { choices: SearchResult[]; total: number; didYouMean?: string };

// Home search box. Asks /search/go (homeSearch) what the query names: one page opens straight away; several pages
// show as a short list right under the box to pick from; nothing found shows a "No results found" note.
// Without JavaScript the form still works: /search/go then answers with a redirect.
export function SearchBox({ placeholder, label, locale }: { placeholder?: string; label: string; locale: Locale }) {
  const router = useRouter();
  const s = S[locale].search;
  const t = SS[locale];
  const wrap = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<{ q: string; out: Extract<Outcome, { choices: SearchResult[] }> } | null>(null);

  // The list closes on Escape and on a click outside the search area.
  useEffect(() => {
    if (!shown) return;
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setShown(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setShown(null); };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [shown]);

  const run = async (query: string) => {
    const term = query.trim();
    if (!term || busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/search/go?format=json&q=${encodeURIComponent(term)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      const out = (await res.json()) as Outcome;
      if ("go" in out) {
        setShown(null);
        router.push(out.go);
        return; // keep the spinner until the page changes
      }
      setShown({ q: term, out });
    } catch {
      window.location.assign(`/search?q=${encodeURIComponent(term)}`); // network trouble: fall back to the results page
      return;
    }
    setBusy(false);
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void run(q);
  };

  const out = shown?.out;
  return (
    <div ref={wrap}>
      <form action="/search/go" role="search" onSubmit={onSubmit} aria-busy={busy || undefined} className="flex rounded-full bg-cream-50 p-1 max-sm:p-[3px] shadow-[0_8px_24px_rgba(38,21,11,.25)] focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-amber">
        <label htmlFor="q" className="sr-only">{label}</label>
        <input
          id="q"
          name="q"
          value={q}
          onChange={(e) => { setQ(e.target.value); setShown(null); }}
          placeholder={placeholder}
          className="min-h-12 max-sm:min-h-9 min-w-0 flex-1 rounded-s-full bg-transparent px-4 text-base text-ink caret-brown placeholder:text-brown-600/80 placeholder-shown:text-ellipsis max-sm:pe-2 max-sm:placeholder:text-[13.5px] focus-visible:outline-none sm:px-6"
        />
        <button aria-label={label} title={label} className="grid h-12 w-14 max-sm:h-9 max-sm:w-11 shrink-0 place-items-center rounded-e-full rounded-s-2xl bg-brown text-amber-soft transition-colors hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
          {busy ? <Loader2 size={22} aria-hidden className="animate-spin" /> : <Search size={22} aria-hidden className="max-sm:size-[18px]" />}
        </button>
      </form>

      {shown && out && (
        <div role="region" aria-live="polite" aria-label={s.resultsFor(shown.q)} className="mt-3 max-sm:mt-2 overflow-hidden rounded-2xl border border-cream-300 bg-cream-50 text-ink shadow-[0_18px_40px_rgba(38,21,11,.28)]">
          {out.choices.length === 0 ? (
            <div className="px-5 py-4">
              <p className="font-bold">{s.emptyTitle}</p>
              <p className="mt-1 text-sm text-brown-600">{s.emptyHint}</p>
              {out.didYouMean && (
                <p className="mt-2 text-sm">
                  {t.didYouMean}:{" "}
                  <button type="button" onClick={() => { setQ(out.didYouMean!); void run(out.didYouMean!); }} className="font-bold text-brown underline underline-offset-4">
                    {out.didYouMean}
                  </button>
                  ?
                </p>
              )}
            </div>
          ) : (
            <>
              <p className="border-b border-cream-300 px-5 py-3 text-sm max-sm:px-4 max-sm:py-2 max-sm:text-[12.5px]">
                <b>{s.count(out.total)}</b> <span className="text-brown-600">{s.resultsFor(shown.q)} · {t.chooseHint}</span>
              </p>
              {/* Phones: one line of pills that scrolls sideways. From sm up: the full list. */}
              <ul className="chip-row gap-2 px-3 max-sm:py-2 sm:block sm:max-h-80 sm:overflow-y-auto sm:px-0 sm:py-1.5">
                {out.choices.map((r) => (
                  <li key={`${r.kind}:${r.slug}`}>
                    <Link href={r.href} className="flex min-h-11 items-center gap-2 rounded-full border border-cream-400 bg-cream-100 pe-1.5 ps-4 hover:bg-cream-200 max-sm:focus-visible:border-brown sm:min-h-12 sm:gap-3 sm:rounded-none sm:border-0 sm:bg-transparent sm:px-5 sm:py-2 sm:hover:bg-cream-200 focus-visible:bg-cream-200 focus-visible:outline-none">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold max-sm:max-w-[56vw] max-sm:text-[13.5px]">{tr(r.title, locale)}</span>
                        {r.meta && <span className="block truncate max-sm:sr-only text-xs text-brown-600">{tr(r.meta, locale)}</span>}
                      </span>
                      <span className="shrink-0 rounded-full bg-amber/20 px-2.5 py-0.5 text-xs font-semibold text-brown-500">{s.kindsOne[r.kind]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {out.total > out.choices.length && (
                <Link href={`/search?q=${encodeURIComponent(shown.q)}`} className="block border-t border-cream-300 px-5 py-3 text-sm font-semibold text-brown-500 underline underline-offset-4 hover:bg-cream-200 max-sm:px-4 max-sm:text-[12.5px]">
                  {t.seeAll} ({out.total})
                </Link>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
