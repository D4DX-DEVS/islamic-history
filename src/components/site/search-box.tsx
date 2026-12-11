import { Search } from "lucide-react";

// GET form to /search/go — works without JS (progressive enhancement). That route opens the page the query names when
// there is exactly one (e.g. "Jeddah"), otherwise the server-rendered results page.
export function SearchBox({ placeholder, label, defaultValue, hint }: { placeholder?: string; label: string; defaultValue?: string; hint?: string }) {
  return (
    <form action="/search/go" role="search" className="flex flex-wrap gap-2.5">
      <label htmlFor="q" className="sr-only">{label}</label>
      <input
        id="q"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="min-h-14 min-w-0 flex-1 basis-80 rounded-xl border-2 border-brown bg-cream-50 px-5 text-lg text-ink caret-brown placeholder:text-brown-600/70 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
      />
      <button aria-label={label} title={label} className="grid size-14 shrink-0 place-items-center rounded-full bg-brown text-cream transition-colors hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
        <Search size={22} aria-hidden />
      </button>
      {hint && <p className="basis-full text-sm text-brown-600">{hint}</p>}
    </form>
  );
}
