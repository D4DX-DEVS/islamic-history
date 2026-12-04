import { Skeleton } from "@/components/ui/skeleton";

// Shown while any (site) route streams in; specific routes may override with their own loading.tsx.
export default function SiteLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="grid gap-4 pb-16">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-44" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    </div>
  );
}
