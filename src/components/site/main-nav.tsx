"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; sub: string };

// FRD NAV-01: four primary tabs. Label in the active language, other language beneath.
// Plain text tabs; the active tab is marked by darker text and a short amber bar underneath.
export function MainNav({ items, ariaLabel, className }: { items: NavItem[]; ariaLabel: string; className?: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return (
    <nav aria-label={ariaLabel} className={cn("grid grid-cols-4 items-stretch gap-0.5 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-1", className)}>
      {items.map((i) => {
        const on = active(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "relative flex min-h-12 flex-col items-center justify-center rounded-xl px-1 pb-1.5 pt-1 text-center leading-tight transition-colors sm:px-4 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber",
              on ? "text-brown" : "text-brown-600 hover:bg-cream-200/70 hover:text-brown",
            )}
          >
            <span className={cn("text-[14px] sm:text-[15px]", on ? "font-bold" : "font-semibold")}>{i.label}</span>
            <span className="font-ui text-[10px] opacity-70">{i.sub}</span>
            <span aria-hidden className={cn("absolute inset-x-4 bottom-0 h-[3px] rounded-full bg-amber transition-opacity", on ? "opacity-100" : "opacity-0")} />
          </Link>
        );
      })}
    </nav>
  );
}
