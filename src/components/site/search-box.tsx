import { Search } from "lucide-react";

// GET form to /search — works without JS (progressive enhancement), server-rendered results.
export function SearchBox({ placeholder, label, defaultValue, hint }: { placeholder?: string; label: string; defaultValue?: string; hint?: string }) {
  return (
    <form action="/search" role="search" className="flex flex-wrap gap-2.5">
      <label htmlFor="q" className="sr-only">{label}</label>
      <input
        id="q"
        name="q"
        defaultValue={defaultValue}
        placeholder={placeholder}
        className="min-h-14 min-w-0 flex-1 basis-80 rounded-xl border-2 border-brown bg-cream-50 px-5 text-lg focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
      />
      <button className="inline-flex min-h-14 items-center gap-2 rounded-xl bg-brown px-8 font-semibold text-cream hover:bg-brown-900">
        <Search size={20} aria-hidden />
        {label}
      </button>
      {hint && <p className="basis-full text-sm text-brown-600">{hint}</p>}
    </form>
  );
}
