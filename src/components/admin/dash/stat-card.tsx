import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function StatCard({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-brown-600">{label}</p>
      <p className="mt-1 text-[30px] font-bold leading-tight text-brown">{value}</p>
      {note && <p className="mt-1 text-xs text-brown-600">{note}</p>}
    </Card>
  );
}

/**
 * Dashboard card. `compact` gives it a fixed height (about the size of a short card such as "Most helpful articles");
 * if the content is longer it scrolls inside the card, so nothing is hidden or dropped. Without `compact` the card
 * grows with its content as before.
 */
export function Panel({ title, children, action, compact = false }: { title: string; children: React.ReactNode; action?: React.ReactNode; compact?: boolean }) {
  return (
    <Card className={cn("p-5", compact && "flex h-52 flex-col")}>
      <div className={cn("mb-3 flex items-center justify-between gap-3", compact && "shrink-0")}>
        <h2 className="text-lg font-bold text-brown">{title}</h2>
        {action}
      </div>
      {compact ? (
        // Focusable so keyboard users can scroll it too.
        <div role="region" aria-label={title} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto pr-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">
          {children}
        </div>
      ) : children}
    </Card>
  );
}

export const Muted = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-brown-600">{children}</p>;
