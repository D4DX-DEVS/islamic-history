import { Skeleton } from "@/components/ui/skeleton";

// Shown inside the CMS shell the moment a sidebar link, tab, filter or pagination link is clicked, while the next page
// renders on the server. Without it the old page stays on screen with no sign the click registered, so people click again.
// Next.js also prefetches this boundary, which lets the navigation start instantly.
export default function CmsLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="grid gap-4">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-9 w-1/3" />
      <Skeleton className="h-16" />
      <Skeleton className="h-72" />
    </div>
  );
}
