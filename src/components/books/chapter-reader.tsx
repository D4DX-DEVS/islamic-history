"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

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
    <Link href={place.href} className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-amber-soft px-5 font-bold text-amber-soft hover:bg-amber-soft hover:text-brown">
      {label}: {place.label}
    </Link>
  );
}

type TocItem = { id: string; label: string };

/** Chapter contents: a collapsible list on small screens and a sticky panel on large ones. The sub-heading being read is
 *  highlighted, links scroll smoothly (unless reduced motion is set), and the small-screen list closes after a tap. */
export function ChapterToc({ items, title }: { items: TocItem[]; title: string }) {
  const [active, setActive] = useState<string | null>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);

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

  const go = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    const el = document.getElementById(`sh-${id}`);
    if (!el || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    // Close the small-screen list first: collapsing it mid-scroll would shift the page and stop the scroll.
    if (detailsRef.current) detailsRef.current.open = false;
    history.pushState(null, "", `#sh-${id}`);
    requestAnimationFrame(() => el.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" }));
  };

  const list = (
    <ol className="space-y-1 pb-2 text-sm leading-[1.7]">
      {items.map((h) => (
        <li key={h.id}>
          <a
            href={`#sh-${h.id}`}
            onClick={(e) => go(e, h.id)}
            aria-current={active === h.id ? "location" : undefined}
            className={`font-ml hover:text-brown hover:underline ${active === h.id ? "font-bold text-brown" : "text-brown-600"}`}
          >
            {h.label}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <details ref={detailsRef} className="rounded-card border border-cream-300 bg-cream-50 px-4 py-2 lg:hidden">
        <summary className="min-h-9 cursor-pointer py-1.5 text-sm font-bold text-brown-500">{title} ({items.length})</summary>
        {list}
      </details>
      <div className="hidden rounded-card border border-cream-300 bg-cream-50 p-4 lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:overflow-auto">
        <p className="mb-2 text-sm font-bold text-brown-500">{title}</p>
        {list}
      </div>
    </>
  );
}
