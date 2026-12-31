"use client";
import { useState, type PointerEvent, type ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

// Two-sided home panel. Front shows the heading and a picture; back shows the details and actions.
// Turns on mouse hover, on keyboard focus inside it (so the back's links are reachable), and on tap for touch
// screens, where there is no hover. On phones the panel is a small tile, too narrow for the back, so a tap opens the same
// back content in a sheet at the bottom of the screen instead. Reduced-motion users get an instant swap instead of the rotation.
export function FlipCard({ front, back, label, closeLabel, className }: { front: ReactNode; back: ReactNode; label: string; closeLabel: string; className?: string }) {
  const [flipped, setFlipped] = useState(false);
  const [sheet, setSheet] = useState(false);
  const onTap = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    if ((e.target as HTMLElement).closest("a,button")) return;
    setFlipped((f) => !f);
  };
  const face = "rounded-card [grid-area:1/1] [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
  return (
    <div className={cn("group h-full max-sm:h-auto [perspective:1400px]", className)} onPointerUp={onTap} data-flipped={flipped}>
      <div
        className={cn(
          "grid h-full min-h-[11rem] max-sm:min-h-0 max-sm:![transform:none] transition-transform duration-700 ease-[cubic-bezier(.2,.75,.25,1)] [transform-style:preserve-3d] motion-reduce:transition-none",
          "[@media(hover:hover)]:group-hover:[transform:rotateY(180deg)] group-focus-within:[transform:rotateY(180deg)] group-data-[flipped=true]:[transform:rotateY(180deg)]",
        )}
      >
        <div
          className={cn(
            face,
            "relative overflow-hidden border border-cream-300 bg-gradient-to-r from-cream-50 via-cream-50 to-[color:var(--tile-end)] text-ink shadow-[0_6px_20px_rgba(58,34,20,.08)]",
          )}
        >
          {front}
          <button type="button" aria-label={label} aria-haspopup="dialog" onClick={() => setSheet(true)} className="absolute inset-0 z-10 rounded-card active:bg-amber/10 focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-amber sm:hidden" />
          <span aria-hidden className="max-sm:hidden absolute bottom-3 end-3 grid size-8 place-items-center rounded-full bg-white text-brown shadow-[0_3px_10px_rgba(58,34,20,.2)]">
            <RotateCw size={15} />
          </span>
        </div>
        <div
          className={cn(
            face,
            "flex flex-col gap-1.5 bg-gradient-to-br from-brown-500 via-brown-800 to-brown-900 px-5 py-4 text-cream-50 shadow-[0_18px_40px_rgba(58,34,20,.28)] [transform:rotateY(180deg)] max-sm:hidden",
          )}
        >
          {back}
        </div>
      </div>
      <Dialog open={sheet} onOpenChange={setSheet}>
        <DialogContent
          closeLabel={closeLabel}
          aria-describedby={undefined}
          className="sheet-in bottom-0 left-0 top-auto flex max-h-[80vh] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-3 overflow-y-auto rounded-b-none rounded-t-[24px] border-0 bg-gradient-to-br from-brown-500 via-brown-800 to-brown-900 px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-5 text-cream-50 [&>button]:hover:bg-cream-50/15"
        >
          <DialogTitle className="sr-only">{label}</DialogTitle>
          {back}
        </DialogContent>
      </Dialog>
    </div>
  );
}
