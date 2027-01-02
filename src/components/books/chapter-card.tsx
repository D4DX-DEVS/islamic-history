// One card per chapter on the book page: number tile, title and years (the outline is on the chapter page). The introduction is not a chapter, so it has its own full-width card above them.
import Link from "next/link";
import { ArrowRight, BookOpenText } from "lucide-react";

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-amber";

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

export function ChapterCard({ href, number, label, period, title }: {
  href: string;
  number: number;
  /** "Chapter N", for screen readers only: the number tile shows it to everyone else. */
  label: string;
  /** The chapter's years. */
  period?: string | null;
  title: string;
}) {
  return (
    <Link href={href} className={`relative flex h-full min-h-[92px] items-center gap-4 overflow-hidden rounded-card border border-cream-300 bg-gradient-to-r from-cream-50 to-cream-100/60 py-4 pe-5 ps-6 shadow-[0_3px_12px_rgba(58,34,20,.06)] transition hover:-translate-y-0.5 hover:border-amber hover:shadow-[0_10px_22px_rgba(58,34,20,.13)] max-sm:min-h-20 max-sm:gap-3.5 max-sm:py-3 max-sm:pe-4 max-sm:ps-5 ${focus}`}>
      <span aria-hidden className="absolute inset-y-0 start-0 w-1 bg-amber" />
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-brown-500 to-brown-800 font-head text-[15px] font-bold text-amber-soft max-sm:size-8 max-sm:text-sm">
        {number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="sr-only">{label}</span>
        <span className="block font-head text-lg font-bold leading-snug text-brown max-sm:text-[17px]">{title}</span>
        {period && <span className="mt-1 block text-sm font-semibold text-brown-500">{period}</span>}
      </span>
    </Link>
  );
}
