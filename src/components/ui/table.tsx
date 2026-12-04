import * as React from "react";
import { cn } from "@/lib/utils";

// Styled table primitives; pair with @tanstack/react-table in CMS lists.
export const Table = ({ className, ...p }: React.TableHTMLAttributes<HTMLTableElement>) => (
  <div className="overflow-x-auto rounded-card border border-cream-300 bg-cream-50">
    <table className={cn("w-full text-left text-sm", className)} {...p} />
  </div>
);

export const Th = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th scope="col" className={cn("border-b border-cream-300 bg-cream-100 px-4 py-3 font-semibold text-brown", className)} {...p} />
);

export const Td = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn("border-b border-cream-300/70 px-4 py-3 align-middle", className)} {...p} />
);
