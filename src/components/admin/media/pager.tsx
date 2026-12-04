import Link from "next/link";

// Server-rendered pagination that works without JS. `params` = the current filters (page excluded).
export function Pager({ base, params, page, pages, total }: { base: string; params: Record<string, string | undefined>; page: number; pages: number; total: number }) {
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    const s = sp.toString();
    return s ? `${base}?${s}` : base;
  };
  const cls = "inline-flex min-h-11 items-center rounded-xl border border-cream-400 px-4 text-sm font-semibold hover:bg-cream-200";
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-brown-600">
      <span>{total} result{total === 1 ? "" : "s"} - page {page} of {pages}</span>
      <span className="flex gap-2">
        {page > 1 ? <Link href={href(page - 1)} className={cls} rel="prev">Previous</Link> : <span className={`${cls} opacity-40`} aria-disabled>Previous</span>}
        {page < pages ? <Link href={href(page + 1)} className={cls} rel="next">Next</Link> : <span className={`${cls} opacity-40`} aria-disabled>Next</span>}
      </span>
    </nav>
  );
}
