import * as React from "react";
import { Card } from "@/components/ui/card";

export const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <Card className="p-5">
    <h2 className="mb-4 font-head text-[color:var(--heading)] text-xl">{title}</h2>
    <div className="flex flex-col gap-4">{children}</div>
  </Card>
);

export function Toggle({ label, ...p }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1 text-[15px]">
      <input type="checkbox" className="size-5 shrink-0 accent-brown" {...p} />
      <span>{label}</span>
    </label>
  );
}
