import * as React from "react";
import { cn } from "@/lib/utils";

// Label + control + error wrapper; pass `error` from React Hook Form / Zod.
export function Field({
  label, htmlFor, error, hint, children, className,
}: { label: string; htmlFor: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-semibold">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-brown-600">{hint}</p>}
      {error && <p role="alert" className="text-xs font-semibold text-[color:var(--danger)]">{error}</p>}
    </div>
  );
}
