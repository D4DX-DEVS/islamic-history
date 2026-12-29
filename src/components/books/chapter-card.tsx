// One card per chapter on the book page: number tile, title with years, and a footer (the outline is on the chapter page). The introduction
// is not a chapter, so it has its own full-width card above them.
import Link from "next/link";
import { ArrowRight, BookOpenText, ChevronDown, ChevronRight } from "lucide-react";

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-amber";
const footer = "flex min-h-12 items-center justify-between gap-3 px-5 text-sm font-semibold text-brown-500";

export function IntroCard({ href, label, title, readLabel }: { href: string; label: string; title: string; readLabel: string }) {
  return (
    <Link href={href} className={`group mt-4 flex flex-wrap items-center gap-x-5 gap-y-4 rounded-card border border-amber bg-gradient-to-r from-cream-100 to-cream-50 p-6 shadow-[0_4px_14px_rgba(58,34,20,.06)] transition hover:shadow-[0_10px_24px_rgba(58,34,20,.14)] max-sm:p-4 ${focus}`}>
      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brown-500 to-brown-800 text-amber-soft max-sm:size-11"><BookOpenText size={24} strokeWidth={1.8} /></span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="block font-head text-2xl font-bold leading-snug text-brown max-sm:text-xl">{title}</span>
        <span className="block text-sm font-semibold text-brown-500">{label}</span>
      </span>
      <span className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brown px-5 font-bold text-amber-soft group-hover:bg-brown-900">{readLabel} <ArrowRight size={18} aria-hidden /></span>
    </Link>
  );
}

export function ChapterCard({ href, number, label, period, title, subheadings, listLabel, readLabel }: {
  href: string;
  number: number;
  /** "Chapter N", for screen readers only: the number tile shows it to everyone else. */
  label: string;
  /** The chapter's years. */
  period?: string | null;
  title: string;
  subheadings: string[];
  listLabel: string;
  /** Footer link text when there are no sub-headings to list. */
  readLabel: string;
}) {
  return (
    <div className="overflow-hidden rounded-card border border-cream-300 bg-cream-50 shadow-[0_4px_14px_rgba(58,34,20,.06)] transition hover:border-amber hover:shadow-[0_10px_24px_rgba(58,34,20,.14)]">
      <Link href={href} className={`group flex min-h-[112px] items-center gap-4 rounded-t-card px-5 py-4 ${focus}`}>
        <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brown-500 to-brown-800 font-head text-xl font-bold text-amber-soft shadow-[0_6px_14px_rgba(58,34,20,.25)]">
          {number}
        </span>
        <span className="min-w-0 flex-1">
          <span className="sr-only">{label}</span>
          <span className="block font-head text-lg font-bold leading-snug text-brown xl:text-xl xl:leading-snug">{title}</span>
          {period && <span className="mt-1 block text-sm font-semibold text-brown-600">{period}</span>}
        </span>
        <ChevronRight size={20} aria-hidden className="shrink-0 text-brown-500 transition-transform group-hover:translate-x-1" />
      </Link>
      <div className="border-t border-cream-300 bg-cream-100/50">
        {subheadings.length > 0 ? (
          <details className="group/list">
            <summary className={`${footer} cursor-pointer list-none hover:bg-cream-200/60 [&::-webkit-details-marker]:hidden ${focus}`}>
              {listLabel} ({subheadings.length})
              <ChevronDown size={18} aria-hidden className="shrink-0 transition-transform group-open/list:rotate-180" />
            </summary>
            <ul className="list-disc border-t border-cream-300 bg-cream-50 py-3 pe-5 ps-10 text-sm leading-[1.9] text-brown-600">{subheadings.map((h, i) => <li key={i}>{h}</li>)}</ul>
          </details>
        ) : (
          <Link href={href} className={`${footer} hover:bg-cream-200/60 ${focus}`}>{readLabel} <ChevronRight size={18} aria-hidden className="shrink-0" /></Link>
        )}
      </div>
    </div>
  );
}
