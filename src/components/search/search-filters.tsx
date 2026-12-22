import type { ReactNode } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { Era, SearchKind } from "@/lib/content/types";
import { tr } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { AccountStrings } from "@/i18n/strings-account";
import type { Length } from "./group";
import { AutoSubmitOnChange } from "./auto-submit";

const chip =
  "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-cream-400 bg-cream-50 px-4 text-[15px] font-semibold has-[:checked]:border-brown has-[:checked]:bg-brown has-[:checked]:text-amber-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber";
const box =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-cream-400 bg-cream-50 px-3.5 text-[15px] has-[:checked]:border-brown has-[:checked]:bg-cream-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-amber";

const KINDS: (SearchKind | "all")[] = ["all", "article", "person", "event", "place", "topic", "glossary", "quiz"];

// Plain GET form: works without JS; results are server-rendered by /search.
export function SearchFilters({
  s, locale, eras, q, kind, selectedEras, length, results,
}: { s: AccountStrings["search"]; locale: Locale; eras: Era[]; q: string; kind: SearchKind | "all"; selectedEras: string[]; length?: Length; results?: ReactNode }) {
  const lens: (Length | "any")[] = ["any", "short", "medium", "long"];
  return (
    // Keyed on the current search so a client-side navigation (Clear filters link, header search, back/forward) remounts the form:
    // defaultValue/defaultChecked only apply on mount, so without the key stale boxes stayed ticked and were re-submitted.
    <form key={JSON.stringify([q, kind, selectedEras, length ?? ""])} action="/search" role="search" className="flex flex-col gap-5">
      <AutoSubmitOnChange />
      <div className="flex flex-wrap gap-2.5">
        <label htmlFor="q" className="sr-only">{s.title}</label>
        <input
          id="q" name="q" type="search" defaultValue={q} placeholder={s.placeholder} maxLength={200}
          className="min-h-14 min-w-0 flex-1 basis-80 rounded-xl border-2 border-brown bg-cream-50 px-5 text-lg focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
        />
        <button className="inline-flex min-h-14 items-center gap-2 rounded-xl bg-brown px-8 font-semibold text-amber-soft hover:bg-brown-900">
          <Search size={20} aria-hidden /> {s.submit}
        </button>
      </div>
      <p className="text-sm text-brown-600">{s.hint}</p>
      {/* Results sit right under the search box, above the filters (only rendered when there is something to show). */}
      {results}

      <fieldset>
        <legend className="mb-2 text-sm font-bold">{s.kind}</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <label key={k} className={chip}>
              <input type="radio" name="kind" value={k} defaultChecked={kind === k} className="sr-only" />
              {s.kinds[k]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-bold">{s.era}</legend>
        <div className="flex flex-wrap gap-2">
          {eras.map((e) => (
            <label key={e.slug} className={box}>
              <input type="checkbox" name="era" value={e.slug} defaultChecked={selectedEras.includes(e.slug)} className="size-4 accent-brown" />
              {tr(e.name, locale)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-bold">{s.length}</legend>
        <div className="flex flex-wrap gap-2">
          {lens.map((l) => (
            <label key={l} className={chip}>
              <input type="radio" name="len" value={l === "any" ? "" : l} defaultChecked={(length ?? "any") === l} className="sr-only" />
              {s.lengths[l]}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-brown-600">{s.lengthNote}</p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <button className="inline-flex min-h-11 items-center rounded-xl border-2 border-brown bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900">{s.apply}</button>
        <Link href="/search" className="text-sm font-semibold text-brown-500 underline underline-offset-4">{s.reset}</Link>
      </div>
      <p className="text-xs text-brown-600">{s.yearPending}</p>
    </form>
  );
}
