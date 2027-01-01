"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { History } from "lucide-react";

const KEY = "ih.recentSearches";
const MAX = 8;

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch { return []; }
}
function write(v: string[]) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage blocked: list simply isn't kept */ } }

/** Recent searches live only in this browser (localStorage); nothing is sent to the server. */
export function RecentSearches({ current, title, empty, clearLabel }: { current: string; title: string; empty: string; clearLabel: string }) {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    const q = current.trim();
    let list = read();
    if (q.length >= 2) {
      list = [q, ...list.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, MAX);
      write(list);
    }
    setItems(list);
  }, [current]);

  return (
    <div className="flex items-center gap-5 max-sm:items-start max-sm:gap-3">
      <span aria-hidden data-deco className="grid size-16 shrink-0 place-items-center rounded-3xl bg-amber-pale/60 text-brown max-sm:size-11 max-sm:rounded-2xl"><History strokeWidth={1.7} className="size-9 max-sm:size-6" /></span>
      <div className="min-w-0 flex-1">
        <h2 className="mb-1 font-head font-bold text-[color:var(--heading)] text-xl max-sm:mb-0.5 max-sm:text-[15px]">{title}</h2>
        {items.length ? (
          <>
            <ul className="chip-row gap-2 max-sm:-me-3.5 max-sm:pe-3.5">
              {items.map((q) => (
                <li key={q}>
                  <Link href={`/search?q=${encodeURIComponent(q)}`} className="inline-flex min-h-11 items-center rounded-full border border-cream-400 bg-cream-50 px-4 text-[15px] max-sm:min-h-9 max-sm:px-3.5 max-sm:text-[13px] hover:bg-cream-200">{q}</Link>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => { write([]); setItems([]); }} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-brown-500 underline underline-offset-4">
              {clearLabel}
            </button>
          </>
        ) : (
          <p className="text-sm max-sm:text-[12px] text-brown-600">{empty}</p>
        )}
      </div>
    </div>
  );
}
