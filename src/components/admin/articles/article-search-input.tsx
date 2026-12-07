"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";

/**
 * Search box for CMS lists (Articles, and the shared Eras/Topics/People/... list). Searching still happens through the
 * form (Filter/Apply button or Enter).
 * Added behaviour: when the box is emptied by hand (Backspace/Delete/cut, or only spaces left), the search term is
 * dropped from the URL straight away, so the full list comes back exactly as if the term had never been applied —
 * the same list "Clear" shows for a search-only filter. Status, era, topic and translation filters are kept and
 * pagination goes back to page 1. The box follows the URL, so it also empties when "Clear" is used.
 */
export function ArticleSearchInput({ placeholder, id }: { placeholder: string; id?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const applied = params.get("q") ?? "";
  const [value, setValue] = useState(applied);
  const [pending, startTransition] = useTransition();
  const resetFor = useRef<string | null>(null); // the applied term we already navigated away from (no repeat requests)

  // Keep the box in step with the URL (Clear link, Back/Forward, status tabs, a new Filter submit).
  useEffect(() => {
    setValue((v) => (v.trim() === applied.trim() ? v : applied)); // keep what the user is typing (e.g. spaces) if it means the same
    resetFor.current = null;
  }, [applied]);

  const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setValue(next);
    if (next.trim() !== "" || applied.trim() === "" || resetFor.current === applied) return;
    resetFor.current = applied;
    const p = new URLSearchParams(params.toString());
    p.delete("q");
    p.delete("page");
    const s = p.toString();
    startTransition(() => router.replace(`${pathname}${s ? `?${s}` : ""}`, { scroll: false }));
  };

  return <Input id={id} name="q" value={value} onChange={onChange} placeholder={placeholder} aria-busy={pending || undefined} />;
}
