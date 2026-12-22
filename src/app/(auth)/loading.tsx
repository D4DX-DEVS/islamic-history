import { Skeleton } from "@/components/ui/skeleton";

// Sign-in page shape while it streams in: brand panel and form panel side by side on large screens.
export default function AuthLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="ലോഡ് ചെയ്യുന്നു" className="mx-auto grid max-w-[1040px] gap-4 lg:min-h-[calc(100dvh-24px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <Skeleton className="h-48 rounded-[28px] lg:h-auto" />
      <div className="grid content-center gap-4 p-6">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    </div>
  );
}
