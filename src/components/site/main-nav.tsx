"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, House, LibraryBig, Search, Shapes, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { home: House, chapters: BookOpen, topics: Shapes, search: Search, library: LibraryBig } satisfies Record<string, LucideIcon>;
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS };

// FRD NAV-01: primary tabs, icon above the Malayalam label.
// The active tab is marked by darker text, an amber icon and a short amber bar underneath.
export function MainNav({ items, ariaLabel, className }: { items: NavItem[]; ariaLabel: string; className?: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return (
    <nav aria-label={ariaLabel} className={cn("flex items-stretch justify-between gap-0.5 sm:justify-center sm:gap-1", className)}>
      {items.map((i) => {
        const on = active(i.href);
        const Icon = ICONS[i.icon];
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "relative flex min-h-14 flex-col items-center gap-1 rounded-xl px-0.5 pb-2 pt-1.5 text-center leading-tight transition-colors sm:px-4 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber",
              on ? "text-brown" : "text-brown-600 hover:bg-cream-200/70 hover:text-brown",
            )}
          >
            <Icon size={22} strokeWidth={1.8} aria-hidden className={cn("shrink-0", on && "text-[#C4741A]")} />
            <span className={cn("text-[11.5px] max-[359px]:text-[10.5px] sm:whitespace-nowrap sm:text-[14px]", on ? "font-bold" : "font-semibold")}>{i.label}</span>
            <span aria-hidden className={cn("absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-amber transition-opacity sm:inset-x-3", on ? "opacity-100" : "opacity-0")} />
          </Link>
        );
      })}
    </nav>
  );
}
