"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; sub: string };

// FRD NAV-01: four primary tabs. Label in the active language, other language beneath.
export function MainNav({ items, ariaLabel }: { items: NavItem[]; ariaLabel: string }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap gap-1.5 rounded-full bg-[#F6E4BF] p-1.5">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={active(i.href) ? "page" : undefined}
          className={cn(
            "flex min-h-11 flex-col items-center justify-center rounded-full px-5 py-1 leading-tight transition-colors",
            active(i.href) ? "bg-brown text-cream" : "text-brown hover:bg-[#E6D3AA]",
          )}
        >
          <span className="text-[15px] font-semibold">{i.label}</span>
          <span className="font-ui text-[10px] opacity-70">{i.sub}</span>
        </Link>
      ))}
    </nav>
  );
}
