// One card per part of a book (introduction or chapter) on the book page. Every card has the same three parts at the same
// height: number tile, label with title (room for two lines), and a footer.
import Link from "next/link";
import { BookOpenText, ChevronDown, ChevronRight } from "lucide-react";

const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-amber";
const footer = "flex min-h-12 items-center justify-between gap-3 px-5 text-sm font-semibold text-brown-500";

export function ChapterCard({ href, number, label, title, subheadings, listLabel, readLabel }: {
  href: string;
  /** Omitted for the introduction, which shows a book icon instead. */
  number?: number;
  label: string;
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
          {number ?? <BookOpenText size={24} strokeWidth={1.8} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-brown-500">{label}</span>
          <span className="mt-0.5 block font-head text-lg font-bold leading-snug text-brown xl:text-xl xl:leading-snug">{title}</span>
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
