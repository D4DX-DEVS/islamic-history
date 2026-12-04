import Link from "next/link";
import type { ArticleStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import type { ArticleChip } from "@/server/cms/dashboard";
import { STATUS_LABEL } from "./format";

const TONE: Record<ArticleStatus, "neutral" | "info" | "amber" | "danger" | "success" | "brand"> = {
  DRAFT: "neutral", IN_TRANSLATION: "info", IN_REVIEW: "amber", CHANGES_REQUESTED: "danger", APPROVED: "success", PUBLISHED: "brand", ARCHIVED: "neutral",
};

export function WorkflowBoard({ cols }: { cols: { status: ArticleStatus; count: number; items: ArticleChip[] }[] }) {
  return (
    <section aria-label="Editorial workflow board" className="overflow-x-auto pb-2">
      <ol className="grid min-w-[1100px] grid-cols-7 gap-3">
        {cols.map((c) => (
          <li key={c.status} className="rounded-card border border-cream-300 bg-cream-50 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-brown">{STATUS_LABEL[c.status]}</h3>
              <Badge tone={TONE[c.status]}>{c.count}</Badge>
            </div>
            {c.items.length === 0 ? (
              <p className="text-xs text-brown-600">No articles</p>
            ) : (
              <ul className="space-y-2">
                {c.items.map((a) => (
                  <li key={a.id}>
                    <Link href={`/admin/articles/${a.id}`} className="block min-h-11 rounded-lg border border-cream-300 bg-cream-100 px-2.5 py-2 text-sm leading-snug hover:bg-cream-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">
                      {a.title}
                    </Link>
                  </li>
                ))}
                {c.count > c.items.length && (
                  <li><Link href={`/admin/articles?status=${c.status}`} className="text-xs font-semibold text-brown-500 underline">View all {c.count}</Link></li>
                )}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
