"use client";
import { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftToLine, ArrowRightToLine, Loader2,
  BarChart3, BookOpen, BookOpenText, Bell, BookMarked, CalendarClock, Castle, GraduationCap, Image as ImageIcon, LayoutPanelTop, Map as MapIcon, MapPin,
  Moon, PenLine, Route, ScrollText, Settings, ShieldCheck, TrendingUp, UserRound, Users, Languages, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { PoweredBy } from "@/components/site/powered-by";
import { NAV_COOKIE, type NavGroup, type NavIcon } from "./nav";
import { AlertsMenu, CmsSearch, ProfileMenu, type BellItem, type ProfileLink } from "./top-bar";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: BarChart3, articles: PenLine, books: BookOpenText, eras: BookOpen, people: UserRound, events: CalendarClock, places: MapPin, dynasties: Castle,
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
  /** Email or phone, shown under the name in the profile menu. */
  contact?: string;
  /** Bell items (counts of work waiting), already filtered by role on the server. */
  alerts?: BellItem[];
  /** Admin pages linked from the profile menu, already filtered by capability on the server. */
  profileLinks?: ProfileLink[];
  /** Already filtered by capability on the server. */
  nav: NavGroup[];
  signOut?: React.ReactNode;
  /** Sidebar collapsed on first render (from the NAV_COOKIE cookie). */
  initialCollapsed?: boolean;
  children: React.ReactNode;
};

export function AdminShell({ roleLabel, userLabel, contact, alerts = [], profileLinks = [], nav, signOut, initialCollapsed = false, children }: ShellProps) {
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
  // Icon-only toggle (←| collapse, |→ expand). Rendered in the brand row when open (and always on phones), and on its own
  // row under the brand when the md+ rail is collapsed, because the 72px rail is too narrow for logo + button side by side.
  const toggleButton = (className?: string) => (
    <button
      type="button"
      onClick={toggle}
      aria-expanded={!collapsed}
      aria-controls="cms-nav-items"
      aria-label={collapsed ? "Expand menu" : "Collapse menu"}
      title={collapsed ? "Expand menu" : "Collapse menu"}
      className={cn(
        "h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cream-300/40 text-cream-300 hover:bg-brown-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber",
        className,
      )}
    >
      {collapsed ? <ArrowRightToLine size={18} strokeWidth={1.8} aria-hidden /> : <ArrowLeftToLine size={18} strokeWidth={1.8} aria-hidden />}
    </button>
  );
  return (
    // md+: the shell is exactly one screen tall and never scrolls itself. The sidebar runs the full height on the left
    // (brand on top, menu below, menu scrolls on its own); the right column holds the top bar and the page, which scrolls
    // on its own. Phones keep a stacked layout (brand + menu, then top bar, then page) with normal page scrolling.
    <div className="cms-scroll flex min-h-screen flex-col bg-cream-100 font-ui md:h-screen md:flex-row md:overflow-hidden">
      {/* Collapsible: md+ shrinks to an icon-only rail (names stay available to screen readers and as hover tooltips);
          on phones, collapsing hides the stacked menu list. */}
      <aside
        className={cn(
          "flex shrink-0 flex-col bg-brown md:h-full motion-safe:transition-[flex-basis] motion-safe:duration-200",
          collapsed ? "md:flex-[0_0_72px]" : "md:flex-[0_0_250px]",
        )}
      >
        {/* Brand block: same height as the top bar so their bottom edges line up. */}
        <div
          className={cn(
            "flex shrink-0 items-center justify-between gap-2 border-b border-cream-300/15 px-3.5 py-3 md:min-h-[72px] md:py-2",
            collapsed && "md:justify-center md:px-1.5",
          )}
        >
          <span className="flex min-w-0 items-center gap-2.5 text-amber-soft" title="Islamic History · CMS">
            <Moon size={28} strokeWidth={1.8} aria-hidden className="shrink-0" />
            <span className={cn("min-w-0 leading-tight", collapsed && "md:sr-only")}>
              <span className="block truncate text-lg font-bold text-cream">Islamic History</span>
              <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-amber-soft/80">CMS</span>
            </span>
          </span>
          {toggleButton(cn("inline-flex", collapsed && "md:hidden"))}
        </div>
        <nav
          aria-label="CMS"
          className={cn(
            // Scrolling stays (wheel, touch, keyboard); only the grey/white scrollbar track is hidden.
            "flex flex-col p-3.5 md:relative md:min-h-0 md:flex-1 md:overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            collapsed && "md:px-1.5",
          )}
        >
          {collapsed && <div className="mb-2 hidden shrink-0 justify-center md:flex">{toggleButton("inline-flex")}</div>}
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
        {/* Pinned to the bottom of the sidebar: the menu above scrolls on its own, so this never moves. */}
        <div className={cn("flex shrink-0 justify-center border-t border-cream-300/15 px-3 py-3", collapsed && "md:px-1.5")}>
          <PoweredBy small compact={collapsed} className="text-cream-300/80 hover:text-cream" nameClassName="text-cream" />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col md:min-h-0">
        {/* Top bar (md+: same height as the brand block): compact search, bell and profile avatar grouped on the right.
            The user's name, role, View app and Sign out live in the avatar's menu. On phones the search drops to its own
            full-width row under the bell and avatar. */}
        <header className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 bg-brown-900 px-5 py-3 text-cream sm:px-7 md:min-h-[72px] md:flex-nowrap md:py-2">
          <div className="order-last w-full md:order-none md:w-72 lg:w-80"><CmsSearch nav={nav} /></div>
          <AlertsMenu items={alerts} />
          <ProfileMenu name={userLabel || roleLabel} role={roleLabel} contact={contact} links={profileLinks} signOut={signOut} />
        </header>
        {/* md:relative keeps absolutely positioned helpers (screen-reader-only labels) inside this scroll area, so they
            cannot stretch the window and bring back page-level scrolling. */}
        <main className="min-w-0 flex-1 p-7 sm:p-8 md:relative md:min-h-0 md:overflow-y-auto">
          <div aria-busy={target ? true : undefined} className={cn("motion-safe:transition-opacity motion-safe:duration-150", target && "opacity-60")}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
