"use client";
import { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftToLine, ArrowRightToLine, Loader2,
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

/** Small spinner on the clicked menu item until its page arrives, so a click always shows it was received. */
function NavPending({ collapsed }: { collapsed: boolean }) {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return (
    <Loader2
      size={14}
      aria-hidden
      className={cn("ms-auto shrink-0 animate-spin opacity-80", collapsed && "md:absolute md:right-1 md:top-1")}
    />
  );
}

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
  // Instant feedback: the clicked menu item turns active and the current page dims at once, instead of both waiting
  // for the server. Tied to the page it was clicked on, so it clears itself as soon as the route changes.
  const [clicked, setClicked] = useState<{ href: string; from: string } | null>(null);
  const target = clicked && clicked.from === path ? clicked.href : null;
  const isActive = (href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + "/"));
  const onNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab / window: page stays
    if (path === href) return; // already here: nothing to wait for
    setClicked({ href, from: path });
  };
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
            // Scrolling stays (wheel, touch, keyboard); only the grey/white scrollbar track is hidden.
            "flex flex-col self-stretch bg-brown p-3.5 max-md:flex-[1_1_100%] md:relative md:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden motion-safe:transition-[flex-basis] motion-safe:duration-200",
            collapsed ? "flex-[0_0_72px] md:px-1.5" : "flex-[0_0_250px]",
          )}
        >
          {/* Icon-only toggle (←| collapse, |→ expand): right-aligned when open, centred on the icon rail when collapsed. */}
          <div className={cn("mb-2 flex shrink-0 justify-end border-b border-cream-300/15 pb-3", collapsed && "md:justify-center")}>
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
          <div id="cms-nav-items" className={cn("flex flex-col gap-3", collapsed && "max-md:hidden")}>
            {nav.map((g) => (
              <div key={g.title} className="flex flex-col gap-1">
                {/* Section heading: small bold caps followed by a thin rule that runs to the edge. */}
                <div className={cn("flex items-center gap-3 px-2 pb-1 pt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-amber-soft/80", collapsed && "md:sr-only")}>
                  <span className="shrink-0">{g.title}</span>
                  <span aria-hidden className="h-px flex-1 bg-cream-300/20" />
                </div>
                {collapsed && <div aria-hidden className="mx-2 my-1 hidden border-t border-cream-300/20 md:block" />}
                {g.items.map(({ href, label, icon, exact }) => {
                  const Icon = ICONS[icon];
                  const on = target ? target === href : isActive(href, exact);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={!target && on ? "page" : undefined}
                      onClick={(e) => onNavClick(e, href)}
                      title={collapsed ? label : undefined}
                      className={cn(
                        "group relative flex min-h-11 items-center gap-3 rounded-xl px-2 text-[14px] font-medium transition-colors",
                        on ? "bg-amber font-semibold text-ink" : "text-cream-300 hover:bg-brown-900 hover:text-cream",
                        collapsed && "md:justify-center md:px-0",
                      )}
                    >
                      {/* Icon sits in its own soft rounded tile, like a button inside the row. */}
                      <span
                        aria-hidden
                        className={cn(
                          "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
                          on ? "bg-ink/10" : "bg-cream-300/10 group-hover:bg-cream-300/15",
                        )}
                      >
                        <Icon size={17} strokeWidth={1.8} />
                      </span>
                      <span className={cn("truncate", collapsed && "md:sr-only")}>{label}</span>
                      <NavPending collapsed={collapsed} />
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </nav>
        {/* md:relative keeps absolutely positioned helpers (screen-reader-only labels) inside this scroll area, so they
            cannot stretch the window and bring back page-level scrolling. */}
        <main className="min-w-0 flex-[1_1_640px] p-7 sm:p-8 md:relative md:overflow-y-auto">
          <div aria-busy={target ? true : undefined} className={cn("motion-safe:transition-opacity motion-safe:duration-150", target && "opacity-60")}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
