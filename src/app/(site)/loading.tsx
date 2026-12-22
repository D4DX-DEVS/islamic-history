import { Skeleton } from "@/components/ui/skeleton";

// Shown while any (site) route streams in; specific routes may override with their own loading.tsx.
// Tall enough to fill the window, so the footer stays below the fold and the first thing seen is the top of the page.
export default function SiteLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="ലോഡ് ചെയ്യുന്നു" className="grid min-h-[110vh] content-start gap-4 pb-16">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-44" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-32" />)}
      </div>
    </div>
  );
}
