import Link from "next/link";
import { qs } from "./format";

/** Server-rendered pagination that works without JS; keeps the other filters. */
export function Pager({ base, params, page, pages, total }: { base: string; params: Record<string, string | undefined>; page: number; pages: number; total: number }) {
  const link = (p: number) => `${base}${qs({ ...params, page: p > 1 ? p : undefined })}`;
  const cls = "inline-flex min-h-11 items-center rounded-xl border border-cream-400 px-4 text-sm font-semibold hover:bg-cream-200";
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-brown-600">{total} result{total === 1 ? "" : "s"} - page {page} of {pages}</p>
      <div className="flex gap-2">
        {page > 1 ? <Link className={cls} href={link(page - 1)}>Previous</Link> : <span aria-disabled className={`${cls} opacity-50`}>Previous</span>}
        {page < pages ? <Link className={cls} href={link(page + 1)}>Next</Link> : <span aria-disabled className={`${cls} opacity-50`}>Next</span>}
      </div>
    </nav>
  );
}
