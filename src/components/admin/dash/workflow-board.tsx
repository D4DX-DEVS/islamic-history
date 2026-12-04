import Link from "next/link";
import type { ArticleStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import type { ArticleChip } from "@/server/cms/dashboard";
import { STATUS_LABEL } from "./format";

const TONE: Record<ArticleStatus, "neutral" | "info" | "amber" | "danger" | "success" | "brand"> = {
  DRAFT: "neutral", IN_TRANSLATION: "info", IN_REVIEW: "amber", CHANGES_REQUESTED: "danger", APPROVED: "success", PUBLISHED: "brand", ARCHIVED: "neutral",
};

/**
 * Editorial workflow board: seven columns with IDENTICAL width and height.
 * - width: `grid-cols-7` = seven equal tracks (`minmax(0,1fr)`), so content can never widen a column.
 * - height: fixed (`h-40`) for every column and every preview card, so counts, empty states and long titles cannot change it.
 * - one preview per column (the most recently updated article); long titles are clamped to 2 lines.
 * - "Read More" appears only when more articles exist than the one shown, and NAVIGATES to the existing Articles page
 *   filtered by that status (`/admin/articles?status=…`) — no popup, no inline expansion.
 * Presentation only: data, counts, links to articles and colours are unchanged.
 */
export function WorkflowBoard({ cols }: { cols: { status: ArticleStatus; count: number; items: ArticleChip[] }[] }) {
  return (
    <section aria-label="Editorial workflow board" className="overflow-x-auto pb-2">
      <ol className="grid min-w-[880px] grid-cols-7 gap-2.5">
        {cols.map((c) => {
          const first = c.items[0];
          const more = c.count > 1; // there are articles beyond the one previewed
          return (
            <li key={c.status} className="flex h-40 min-w-0 flex-col overflow-hidden rounded-card border border-cream-300 bg-cream-50 p-2.5">
              <div className="mb-2 flex h-9 shrink-0 items-start justify-between gap-1.5">
                <h3 className="text-[13px] font-bold leading-tight text-brown">{STATUS_LABEL[c.status]}</h3>
                <Badge tone={TONE[c.status]}>{c.count}</Badge>
              </div>

              {first ? (
                <Link
                  href={`/admin/articles/${first.id}`}
                  title={first.title}
                  className="block h-12 shrink-0 overflow-hidden rounded-lg border border-cream-300 bg-cream-100 px-2 py-1.5 text-[13px] leading-snug hover:bg-cream-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
                >
                  <span className="line-clamp-2 break-words">{first.title}</span>
                </Link>
              ) : (
                <p className="flex h-12 shrink-0 items-center text-xs text-brown-600">No articles</p>
              )}

              {more && (
                <Link
                  href={`/admin/articles?status=${c.status}`}
                  aria-label={`Read more: all ${c.count} ${STATUS_LABEL[c.status]} articles`}
                  className="mt-auto inline-flex min-h-8 items-center text-xs font-semibold text-brown-500 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
                >
                  Read More
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
