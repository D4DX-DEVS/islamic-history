"use client";
import * as React from "react";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;
export const DialogDescription = D.Description;

export const DialogTitle = React.forwardRef<HTMLHeadingElement, React.ComponentPropsWithoutRef<typeof D.Title>>(
  ({ className, ...p }, ref) => <D.Title ref={ref} className={cn("font-head text-xl font-bold text-brown", className)} {...p} />,
);
DialogTitle.displayName = "DialogTitle";

export function DialogContent({
  className, children, closeLabel = "Close", ...p
}: React.ComponentPropsWithoutRef<typeof D.Content> & { closeLabel?: string }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-brown-900/60" />
      <D.Content
        className={cn(
          "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-card border border-cream-300 bg-cream p-6 shadow-2xl",
          className,
        )}
        {...p}
      >
        {children}
        <D.Close aria-label={closeLabel} className="absolute right-3 top-3 grid size-10 place-items-center rounded-full hover:bg-cream-200">
          <X size={20} />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}
