"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronRight, ListTree } from "lucide-react";
import { TopicIcon } from "./topic-icon";

// Reading aids for book pages, matching the article reader: a progress bar, a contents list that follows the reader,
// and "continue reading" from the last chapter opened on this device. Nothing here is required for the page to work.

const lastKey = (slug: string) => `book-last:${slug}`;
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Thin bar at the top of the window showing how far through the element with `targetId` the reader is. */
export function ReadingProgress({ targetId, label }: { targetId: string; label: string }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let raf = 0;
    const calc = () => {
      const el = document.getElementById(targetId);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setProgress(total <= 0 ? (r.top < 0 ? 100 : 0) : Math.min(100, Math.max(0, Math.round((-r.top / total) * 100))));
    };
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(calc); };
    calc();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, [targetId]);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="fixed inset-x-0 top-0 z-40 h-1 bg-transparent">
      <div className="h-full bg-amber transition-[width] duration-100" style={{ width: `${progress}%` }} />
    </div>
  );
}

/** Remembers on this device which part of the book was opened last (0 = introduction). Renders nothing. */
export function RememberPlace({ slug, number }: { slug: string; number: number }) {
  useEffect(() => {
    try { localStorage.setItem(lastKey(slug), String(number)); } catch { /* storage unavailable: nothing to remember */ }
  }, [slug, number]);
  return null;
}

type Place = { number: number; label: string; href: string };

/** "Continue reading: …" button, shown only when the reader has already gone past the first part of the book. */
export function ContinueReading({ slug, places, label }: { slug: string; places: Place[]; label: string }) {
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => {
    let n: number | null = null;
    try { const v = localStorage.getItem(lastKey(slug)); n = v === null ? null : Number(v); } catch { /* ignore */ }
    const hit = n === null ? undefined : places.find((p) => p.number === n);
    setPlace(hit && hit !== places[0] ? hit : null);
  }, [slug, places]);
  if (!place) return null;
  return (
    <Link href={place.href} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900">
      {label}: {place.label}
    </Link>
  );
}

/** Id of the chapter banner, where the first contents entry leads. */
const CHAPTER_TOP = "chapter-top";
type TocItem = { id: string; label: string };

/** Chapter contents: the chapter itself, then its sub-headings. `look`: "panel" is the card beside the text on large screens
 *  (sticky inside a frame as tall as the page); "list" is the collapsible list above the text on small ones. The sub-heading
 *  being read is highlighted, links scroll smoothly (unless reduced motion is set), and the small-screen list closes after a tap. */
export function ChapterToc({ items, title, chapter, look }: { items: TocItem[]; title: string; chapter: string; look: "panel" | "list" }) {
  const [active, setActive] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(`sh-${i.id}`)).filter((e): e is HTMLElement => !!e);
    if (!els.length) return;
    let raf = 0;
    const calc = () => {
      // The last heading whose top has passed a line a quarter of the way down the window is the one being read.
      const line = window.innerHeight * 0.25;
      let cur: string | null = null;
      for (const el of els) { if (el.getBoundingClientRect().top <= line) cur = el.id.slice(3); else break; }
      setActive(cur);
    };
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(calc); };
    calc();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, [items]);

  // A long contents list scrolls inside the card: keep the entry being read in sight (the page itself never moves).
  useEffect(() => {
    const box = panelRef.current, row = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !row) return;
    const b = box.getBoundingClientRect(), r = row.getBoundingClientRect();
    if (r.top < b.top) box.scrollTop += r.top - b.top - 8;
    else if (r.bottom > b.bottom) box.scrollTop += r.bottom - b.bottom + 8;
  }, [active]);

  const go = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(id);
    if (!el || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    // Close the small-screen list first: collapsing it mid-scroll would shift the page and stop the scroll.
    if (detailsRef.current) detailsRef.current.open = false;
    history.pushState(null, "", `#${id}`);
    requestAnimationFrame(() => el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" }));
  };

  const rows = [{ id: CHAPTER_TOP, label: chapter, on: active === null, icon: <BookOpen size={20} strokeWidth={1.75} aria-hidden className="shrink-0" /> },
    ...items.map((h) => ({ id: `sh-${h.id}`, label: h.label, on: active === h.id, icon: <TopicIcon text={h.label} className="shrink-0" /> }))];
  const list = (
    <ol className="divide-y divide-cream-300/70 p-2 text-sm leading-[1.6]">
      {rows.map((r) => (
        <li key={r.id}>
          <a
            href={`#${r.id}`}
            onClick={(e) => go(e, r.id)}
            aria-current={r.on ? "location" : undefined}
            className={`flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 font-ml font-semibold text-brown ${r.on ? "bg-cream-100" : ""}`}
          >
            {r.icon}
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{r.label}</span>
            <ChevronRight size={16} aria-hidden className="shrink-0" />
          </a>
        </li>
      ))}
    </ol>
  );
  if (look === "list") return (
    <details ref={detailsRef} className="group rounded-card border border-cream-300 bg-cream-50 lg:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 px-4 text-sm font-bold text-brown-500 [&::-webkit-details-marker]:hidden">
        <ListTree size={18} aria-hidden /> {title} ({items.length})
        <ChevronRight size={18} aria-hidden className="ms-auto transition-transform group-open:rotate-90" />
      </summary>
      {list}
    </details>
  );
  return (
    <div className="h-full rounded-[24px] border border-cream-300 bg-cream-50">
      <div className="sticky top-2 flex max-h-[calc(100vh-1rem)] flex-col">
        <p className="flex shrink-0 items-center gap-3 rounded-t-[23px] bg-banner px-5 py-4 font-head text-base font-bold text-cream"><ListTree size={22} aria-hidden className="text-amber-soft" /> {title}</p>
        <div ref={panelRef} className="min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{list}</div>
      </div>
    </div>
  );
}
