import * as React from "react";
import { cn } from "@/lib/utils";

export const Card = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("rounded-card border border-cream-300 bg-cream-50 text-ink", className)} {...p} />
);

export const CardHover = ({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) => (
  <Card
    className={cn("transition duration-150 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(58,34,20,.18)]", className)}
    {...p}
  />
);
