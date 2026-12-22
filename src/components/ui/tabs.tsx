"use client";
import * as React from "react";
import * as T from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const Tabs = T.Root;
export const TabsContent = T.Content;

export const TabsList = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof T.List>) => (
  <T.List className={cn("inline-flex gap-1.5 rounded-full bg-cream-100 p-1", className)} {...p} />
);

export const TabsTrigger = ({ className, ...p }: React.ComponentPropsWithoutRef<typeof T.Trigger>) => (
  <T.Trigger
    className={cn("min-h-10 rounded-full px-4 text-sm font-semibold text-brown data-[state=active]:bg-brown data-[state=active]:text-amber-soft", className)}
    {...p}
  />
);
