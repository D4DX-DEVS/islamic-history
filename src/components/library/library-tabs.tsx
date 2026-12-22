"use client";
import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

// Tab shell only; panel contents are server-rendered and passed in.
export function LibraryTabs({ tabs, panels }: { tabs: { id: string; label: string; count: React.ReactNode }[]; panels: Record<string, React.ReactNode> }) {
  return (
    <Tabs defaultValue={tabs[0]?.id}>
      <div className="-mx-4 overflow-x-auto px-4 pb-1">
        <TabsList className="flex w-max" aria-label="Library">
          {tabs.map((t) => (
            <TabsTrigger key={t.id} value={t.id} className="whitespace-nowrap">
              {t.label} <span className="ms-1 text-xs opacity-70">({t.count})</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((t) => (
        <TabsContent key={t.id} value={t.id} className="mt-6">
          {panels[t.id]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
