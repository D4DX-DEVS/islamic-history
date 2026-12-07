"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftToLine, ArrowRightToLine,
  BarChart3, BookOpen, Bell, BookMarked, CalendarClock, Castle, Globe2, GraduationCap, Image as ImageIcon, LayoutPanelTop, Map as MapIcon, MapPin,
  Moon, PenLine, Route, ScrollText, Settings, ShieldCheck, TrendingUp, UserRound, Users, Languages, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_COOKIE, type NavGroup, type NavIcon } from "./nav";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: BarChart3, articles: PenLine, eras: BookOpen, people: UserRound, events: CalendarClock, places: MapPin, dynasties: Castle,
  references: BookMarked, glossary: Languages, timeline: TrendingUp, maps: MapIcon, media: ImageIcon, quizzes: GraduationCap, paths: Route,
  notifications: Bell, banners: LayoutPanelTop, reports: ShieldCheck, analytics: BarChart3, users: Users, audit: ScrollText, settings: Settings,
};

type ShellProps = {
  roleLabel: string;
  userLabel?: string;
  /** Already filtered by capability on the server. */
  nav: NavGroup[];
  signOut?: React.ReactNode;
  /** Sidebar collapsed on first render (from the NAV_COOKIE cookie). */
  initialCollapsed?: boolean;
  children: React.ReactNode;
};

export function AdminShell({ roleLabel, userLabel, nav, signOut, initialCollapsed = false, children }: ShellProps) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () =>
    setCollapsed((c) => {
      const next = !c;
      document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "open"}; path=/admin; max-age=31536000; samesite=lax`;
      return next;
    });
  return (
    // md+: the shell is exactly one screen tall and never scrolls itself; the sidebar and the main content each scroll on
    // their own. Phones keep the original stacked layout (menu, then page) with normal page scrolling.
    <div className="flex min-h-screen flex-col bg-cream-100 font-ui md:h-screen md:overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3.5 bg-brown-900 px-7 py-3 text-cream">
        <span className="flex items-center gap-3 text-amber-soft">
          <Moon size={28} strokeWidth={1.8} aria-hidden />
          <span className="text-lg font-bold text-cream">Islamic History · CMS</span>
        </span>
        <span className="flex items-center gap-3.5 text-sm">
          <Link href="/" className="inline-flex items-center gap-1 underline"><Globe2 size={14} aria-hidden />View app</Link>
          {userLabel && <span className="max-w-[220px] truncate text-cream-300" title={userLabel}>{userLabel}</span>}
          <span className="rounded-full bg-amber px-3.5 py-1.5 font-bold text-ink">Role: {roleLabel}</span>
          {signOut}
        </span>
      </header>
      {/* md+: the sidebar/content row fills the rest of the screen (min-h-0 lets it shrink so its children can scroll). */}
      <div className="flex flex-wrap md:min-h-0 md:flex-1 md:flex-nowrap">
        {/* Collapsible: md+ shrinks to an icon-only rail (names stay available to screen readers and as hover tooltips);
            on phones, collapsing hides the stacked menu list. */}
        <nav
          aria-label="CMS"
          className={cn(
            "flex flex-col gap-0.5 self-stretch bg-brown p-3.5 max-md:flex-[1_1_100%] md:relative md:overflow-y-auto motion-safe:transition-[flex-basis] motion-safe:duration-200",
            collapsed ? "flex-[0_0_72px] md:px-1.5" : "flex-[0_0_250px]",
          )}
        >
          {/* Icon-only toggle (←| collapse, |→ expand): right-aligned when open, centred on the icon rail when collapsed. */}
          <div className={cn("mb-1 flex shrink-0 justify-end", collapsed && "md:justify-center")}>
            <button
              type="button"
              onClick={toggle}
              aria-expanded={!collapsed}
              aria-controls="cms-nav-items"
              aria-label={collapsed ? "Expand menu" : "Collapse menu"}
              title={collapsed ? "Expand menu" : "Collapse menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300/40 text-cream-300 hover:bg-brown-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
            >
              {collapsed ? <ArrowRightToLine size={18} strokeWidth={1.8} aria-hidden /> : <ArrowLeftToLine size={18} strokeWidth={1.8} aria-hidden />}
            </button>
          </div>
          <div id="cms-nav-items" className={cn("flex flex-col gap-0.5", collapsed && "max-md:hidden")}>
            {nav.map((g) => (
              <div key={g.title} className="mb-2">
                <div className={cn("px-3.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-amber-soft/70", collapsed && "md:sr-only")}>{g.title}</div>
                {collapsed && <div aria-hidden className="mx-2 my-2 hidden border-t border-cream-300/20 md:block" />}
                {g.items.map(({ href, label, icon, exact }) => {
                  const Icon = ICONS[icon];
                  const on = exact ? path === href : path === href || path.startsWith(href + "/");
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={on ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      className={cn(
                        "flex min-h-10 items-center gap-3 rounded-xl px-3.5 text-[14px]",
                        on ? "bg-amber font-semibold text-ink" : "text-cream-300 hover:bg-brown-900",
                        collapsed && "md:justify-center md:px-0",
                      )}
                    >
                      <Icon size={18} strokeWidth={1.8} aria-hidden className="shrink-0" />
                      <span className={cn(collapsed && "md:sr-only")}>{label}</span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </nav>
        {/* md:relative keeps absolutely positioned helpers (screen-reader-only labels) inside this scroll area, so they
            cannot stretch the window and bring back page-level scrolling. */}
        <main className="min-w-0 flex-[1_1_640px] p-7 sm:p-8 md:relative md:overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
