"use client";
import * as React from "react";
import * as M from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const DropdownMenu = M.Root;
export const DropdownMenuTrigger = M.Trigger;

export const DropdownMenuContent = ({ className, sideOffset = 6, ...p }: React.ComponentPropsWithoutRef<typeof M.Content>) => (
  <M.Portal>
    <M.Content sideOffset={sideOffset} className={cn("z-50 min-w-48 rounded-xl border border-cream-300 bg-cream-50 p-1.5 shadow-xl", className)} {...p} />
  </M.Portal>
);

export const DropdownMenuItem = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof M.Item>) => (
  <M.Item
    className={cn("flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-lg px-3 text-sm outline-none data-[highlighted]:bg-cream-200", className)}
    {...p}
  />
);

export const DropdownMenuSeparator = () => <M.Separator className="my-1 h-px bg-cream-300" />;
