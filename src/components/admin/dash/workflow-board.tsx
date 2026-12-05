import Link from "next/link";
import type { ArticleStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import type { ArticleChip } from "@/server/cms/dashboard";
import { STATUS_LABEL } from "./format";

const TONE: Record<ArticleStatus, "neutral" | "info" | "amber" | "danger" | "success" | "brand"> = {
  DRAFT: "neutral", IN_TRANSLATION: "info", IN_REVIEW: "amber", CHANGES_REQUESTED: "danger", APPROVED: "success", PUBLISHED: "brand", ARCHIVED: "neutral",
};

/**
 * Editorial workflow board — layout only.
 * Grid: 1 column on phones, 2 from `sm`, 4 from `xl` (rows of 4 + 3). Equal tracks, so every column has the same width,
 * and no horizontal scrolling at any size.
 * Every column has the same fixed height (`h-72` = 288 px) and the same three-part structure:
 *   1. header   — one line: stage name (truncated with a tooltip if ever too long) + count badge;
 *   2. content  — one fixed-height preview card (or a same-size "No articles" placeholder), roomy line-height so
 *                 Malayalam glyphs are never clipped, title clamped to 3 lines;
 *   3. footer   — fixed-height slot at the bottom for "Read More" (shown only when more than one article exists).
 * Behaviour is unchanged: the preview links to the article, "Read More" navigates to the Articles page for that status.
 */
export function WorkflowBoard({ cols }: { cols: { status: ArticleStatus; count: number; items: ArticleChip[] }[] }) {
  return (
    <section aria-label="Editorial workflow board">
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cols.map((c) => {
          const first = c.items[0];
          const more = c.count > 1; // there are articles beyond the one previewed
          const label = STATUS_LABEL[c.status];
          return (
            <li key={c.status} className="flex h-72 min-w-0 flex-col rounded-card border border-cream-300 bg-cream-50 p-4">
              <div className="mb-3 flex h-8 shrink-0 items-center justify-between gap-3">
                <h3 title={label} className="min-w-0 truncate whitespace-nowrap text-sm font-bold text-brown">{label}</h3>
                <Badge tone={TONE[c.status]} className="shrink-0">{c.count}</Badge>
              </div>

              {first ? (
                <Link
                  href={`/admin/articles/${first.id}`}
                  title={first.title}
                  className="block h-[6.75rem] shrink-0 overflow-hidden rounded-lg border border-cream-300 bg-cream-100 px-3.5 py-3 text-sm leading-[1.75] hover:bg-cream-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
                >
                  <span className="line-clamp-3 break-words">{first.title}</span>
                </Link>
              ) : (
                <p className="flex h-[6.75rem] shrink-0 items-center justify-center rounded-lg border border-dashed border-cream-300 text-sm text-brown-600">
                  No articles
                </p>
              )}

              <div className="mt-auto flex h-9 shrink-0 items-center">
                {more && (
                  <Link
                    href={`/admin/articles?status=${c.status}`}
                    aria-label={`Read more: all ${c.count} ${label} articles`}
                    className="inline-flex min-h-9 items-center text-sm font-semibold text-brown-500 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
                  >
                    Read More
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
