"use client";
import { useState, type PointerEvent, type ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

// Two-sided home panel. Front shows only the heading; back shows the details and actions.
// Turns on mouse hover, on keyboard focus inside it (so the back's links are reachable), and on tap for touch
// screens, where there is no hover. Reduced-motion users get an instant swap instead of the rotation.
export function FlipCard({ front, back, className }: { front: ReactNode; back: ReactNode; className?: string }) {
  const [flipped, setFlipped] = useState(false);
  const onTap = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    if ((e.target as HTMLElement).closest("a,button")) return;
    setFlipped((f) => !f);
  };
  const face = "rounded-card [grid-area:1/1] [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
  return (
    <div className={cn("group h-full [perspective:1400px]", className)} onPointerUp={onTap} data-flipped={flipped}>
      <div
        className={cn(
          "grid h-full min-h-[17rem] transition-transform duration-700 ease-[cubic-bezier(.2,.75,.25,1)] [transform-style:preserve-3d] motion-reduce:transition-none",
          "[@media(hover:hover)]:group-hover:[transform:rotateY(180deg)] group-focus-within:[transform:rotateY(180deg)] group-data-[flipped=true]:[transform:rotateY(180deg)]",
        )}
      >
        <div
          className={cn(
            face,
            "relative flex flex-col items-center justify-center gap-3 border border-cream-300 bg-cream-50 p-6 text-center text-ink shadow-[0_6px_20px_rgba(58,34,20,.06)]",
          )}
        >
          {front}
          <RotateCw aria-hidden size={18} className="absolute bottom-4 end-4 text-brown-500/60" />
        </div>
        <div
          className={cn(
            face,
            "flex flex-col gap-2 bg-gradient-to-br from-brown-500 via-brown-800 to-brown-900 p-5 text-cream-50 shadow-[0_18px_40px_rgba(58,34,20,.28)] [transform:rotateY(180deg)] sm:p-6",
          )}
        >
          {back}
        </div>
      </div>
    </div>
  );
}
