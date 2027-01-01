import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, FileText, Layers, RotateCw, Search, SlidersHorizontal, type LucideIcon } from "lucide-react";
import type { Era, SearchKind } from "@/lib/content/types";
import { tr } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { AccountStrings } from "@/i18n/strings-account";
import type { Length } from "./group";
import { AutoSubmitOnChange } from "./auto-submit";

const chip =
  "relative inline-flex min-h-11 cursor-pointer items-center rounded-full border border-cream-400 bg-cream-50 px-5 text-[15px] shadow-[0_2px_4px_rgba(58,34,20,.1)] max-sm:min-h-10 max-sm:px-3.5 max-sm:text-[13px] font-semibold has-[:checked]:border-brown has-[:checked]:bg-brown has-[:checked]:text-amber-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber";
const box =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-cream-400 bg-cream-50 px-3.5 text-[15px] shadow-[0_2px_4px_rgba(58,34,20,.1)] max-sm:min-h-10 max-sm:px-3 max-sm:text-[13px] has-[:checked]:border-brown has-[:checked]:bg-cream-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber";

const Legend = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <legend className="mb-2.5 text-[17px] font-bold text-[color:var(--heading)] max-sm:mb-2 max-sm:text-sm">
    <span className="flex items-center gap-2.5 max-sm:gap-2"><Icon aria-hidden strokeWidth={1.8} className="size-6 shrink-0 max-sm:size-[18px]" />{children}</span>
  </legend>
);

const KINDS: (SearchKind | "all")[] = ["all", "article", "person", "event", "place", "topic", "glossary", "quiz"];

// Plain GET form: works without JS; results are server-rendered by /search.
export function SearchFilters({
  s, locale, eras, q, kind, selectedEras, length, results,
}: { s: AccountStrings["search"]; locale: Locale; eras: Era[]; q: string; kind: SearchKind | "all"; selectedEras: string[]; length?: Length; results?: ReactNode }) {
  const lens: (Length | "any")[] = ["any", "short", "medium", "long"];
  return (
    // Keyed on the current search so a client-side navigation (Clear filters link, header search, back/forward) remounts the form:
    // defaultValue/defaultChecked only apply on mount, so without the key stale boxes stayed ticked and were re-submitted.
    <form key={JSON.stringify([q, kind, selectedEras, length ?? ""])} action="/search" role="search" className="flex flex-col gap-6 max-sm:gap-3.5">
      <AutoSubmitOnChange />
      <div className="flex gap-4 max-sm:gap-2">
        <label htmlFor="q" className="sr-only">{s.title}</label>
        <div className="relative min-w-0 flex-1">
          <Search aria-hidden size={24} className="pointer-events-none absolute start-6 top-1/2 -translate-y-1/2 text-brown max-sm:hidden" />
          <input
            id="q" name="q" type="search" defaultValue={q} placeholder={s.placeholder} maxLength={200}
            className="min-h-14 w-full rounded-xl border border-brown bg-cream-50 pe-5 ps-[68px] text-lg placeholder-shown:text-ellipsis max-sm:min-h-11 max-sm:px-4 max-sm:rounded-full max-sm:text-base max-sm:placeholder:text-[13.5px] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
          />
        </div>
        <button className="grid size-14 shrink-0 place-items-center rounded-xl bg-brown text-amber-soft shadow-[0_2px_6px_rgba(58,34,20,.25)] hover:bg-brown-900 max-sm:size-11 max-sm:rounded-full" aria-label={s.submit} title={s.submit}>
          <Search size={24} aria-hidden className="max-sm:size-[22px]" />
        </button>
      </div>
      <p className="-mt-2 text-sm text-brown-600 max-sm:mt-0 max-sm:text-[12px]">{s.hint}</p>
      {/* Results sit right under the search box, above the filters (only rendered when there is something to show). */}
      {results}

      <fieldset className="max-sm:min-w-0">
        <Legend icon={Layers}>{s.kind}</Legend>
        <div className="chip-row gap-2 max-sm:-mx-4 max-sm:px-4">
          {KINDS.map((k) => (
            <label key={k} className={chip}>
              <input type="radio" name="kind" value={k} defaultChecked={kind === k} className="sr-only" />
              {s.kinds[k]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="max-sm:min-w-0">
        <Legend icon={CalendarDays}>{s.era}</Legend>
        <div className="chip-row gap-2 max-sm:-mx-4 max-sm:px-4">
          {eras.map((e) => (
            <label key={e.slug} className={box}>
              <input type="checkbox" name="era" value={e.slug} defaultChecked={selectedEras.includes(e.slug)} className="size-4 accent-brown" />
              {tr(e.name, locale)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="max-sm:min-w-0">
        <Legend icon={FileText}>{s.length}</Legend>
        <div className="chip-row gap-2 max-sm:-mx-4 max-sm:px-4">
          {lens.map((l) => (
            <label key={l} className={chip}>
              <input type="radio" name="len" value={l === "any" ? "" : l} defaultChecked={(length ?? "any") === l} className="sr-only" />
              {s.lengths[l]}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-brown-600">{s.lengthNote}</p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-x-7 gap-y-2 rounded-2xl border border-cream-400 px-5 py-2.5 max-sm:gap-x-5 max-sm:px-3 max-sm:py-2">
        <button className="inline-flex min-h-11 items-center gap-2.5 rounded-xl border-2 border-brown bg-brown px-6 font-bold text-amber-soft hover:bg-brown-900 max-sm:min-h-10 max-sm:px-4 max-sm:text-[13.5px]"><SlidersHorizontal aria-hidden size={20} />{s.apply}</button>
        <Link href="/search" className="inline-flex min-h-11 items-center gap-2 font-semibold text-brown-500 hover:text-brown max-sm:min-h-10 max-sm:text-sm"><RotateCw aria-hidden size={20} /><span className="border-b border-current pb-0.5">{s.reset}</span></Link>
      </div>
      <p className="-mt-2 text-sm text-brown-600 max-sm:mt-0 max-sm:text-[12px]">{s.yearPending}</p>
    </form>
  );
}
