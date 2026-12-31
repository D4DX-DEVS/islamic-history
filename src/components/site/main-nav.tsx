"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, House, LibraryBig, Search, Shapes, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = { home: House, chapters: BookOpen, topics: Shapes, search: Search, library: LibraryBig } satisfies Record<string, LucideIcon>;
export type NavItem = { href: string; label: string; /** Used in the bottom bar, where space is tight. */ shortLabel?: string; icon: keyof typeof ICONS };

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

// FRD NAV-01: primary tabs, icon above the Malayalam label.
// The active tab is marked by darker text, an amber icon and a short amber bar underneath.
export function MainNav({ items, ariaLabel, className }: { items: NavItem[]; ariaLabel: string; className?: string }) {
  const path = usePathname();
  return (
    <nav aria-label={ariaLabel} className={cn("flex items-stretch justify-between gap-0.5 sm:justify-center sm:gap-1", className)}>
      {items.map((i) => {
        const on = isActive(path, i.href);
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
            <Icon size={22} strokeWidth={1.8} aria-hidden className={cn("shrink-0", on && "text-[color:var(--icon-amber)]")} />
            <span className={cn("text-[11.5px] max-[359px]:text-[10.5px] sm:whitespace-nowrap sm:text-[14px]", on ? "font-bold" : "font-semibold")}>{i.label}</span>
            <span aria-hidden className={cn("absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-amber transition-opacity sm:inset-x-3", on ? "opacity-100" : "opacity-0")} />
          </Link>
        );
      })}
    </nav>
  );
}

/** Icon in its pill. The pill fills in when the tab is open, and tints while a tapped tab is still loading. */
function BottomIcon({ icon: Icon, on }: { icon: LucideIcon; on: boolean }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-[30px] w-[52px] place-items-center rounded-full transition duration-300 group-active:scale-90 motion-reduce:transition-none",
        on ? "bg-brown text-amber-soft shadow-[0_4px_10px_rgba(58,34,20,.25)]" : pending ? "bg-amber/30 text-brown" : "text-brown-600",
      )}
    >
      <Icon size={21} strokeWidth={on ? 2.1 : 1.8} />
    </span>
  );
}

/** Phones only: the same tabs as MainNav, fixed to the bottom of the screen. Page space for it comes from --bottom-nav. */
export function BottomNav({ items, ariaLabel }: { items: NavItem[]; ariaLabel: string }) {
  const path = usePathname();
  return (
    <nav
      aria-label={ariaLabel}
      data-bottom-nav
      className="fixed inset-x-0 bottom-0 z-40 h-[var(--bottom-nav)] rounded-t-[20px] border-t border-cream-300 bg-cream-50 px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_rgba(58,34,20,.12)] sm:hidden print:hidden"
    >
      {/* Widths follow the labels: "അധ്യായങ്ങൾ" needs more than a fifth of a narrow screen. */}
      <ul className="mx-auto flex h-full max-w-[520px] list-none p-0">
        {items.map((i) => {
          const on = isActive(path, i.href);
          return (
            <li key={i.href} className="flex-auto">
              <Link
                href={i.href}
                aria-current={on ? "page" : undefined}
                className="group flex h-full flex-col items-center justify-center gap-0.5 rounded-2xl [-webkit-tap-highlight-color:transparent] focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-4 focus-visible:outline-amber"
              >
                <BottomIcon icon={ICONS[i.icon]} on={on} />
                <span className={cn("whitespace-nowrap text-[clamp(10.5px,2.8vw,12px)] leading-[1.5] transition-colors duration-300", on ? "font-bold text-brown" : "font-semibold text-brown-600")}>{i.shortLabel ?? i.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
