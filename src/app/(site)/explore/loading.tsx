import { Skeleton } from "@/components/ui/skeleton";
import { getMessages } from "@/i18n/server";

// Shaped like the Explore page (hero, then card grids) and tall enough that the footer stays below the fold while the
// page streams in, so the first thing seen is the top of the page rather than a spinner sitting on the footer.
export default async function Loading() {
  const { t } = await getMessages();
  return (
    <div role="status" aria-busy="true" aria-label={t.states.loading} className="grid min-h-[110vh] content-start gap-6 pb-16">
      <span className="sr-only">{t.states.loading}</span>
      <Skeleton className="h-[200px] rounded-[28px]" />
      <Skeleton className="h-6 w-40" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40" />)}
      </div>
      <Skeleton className="h-6 w-40" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28" />)}
      </div>
    </div>
  );
}
