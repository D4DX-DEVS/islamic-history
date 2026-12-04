"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, BookOpen, Bell, BookMarked, CalendarClock, Castle, Globe2, GraduationCap, Image as ImageIcon, LayoutPanelTop, Map as MapIcon, MapPin,
  Moon, PenLine, Route, ScrollText, Settings, ShieldCheck, TrendingUp, UserRound, Users, Languages, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavGroup, NavIcon } from "./nav";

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
  children: React.ReactNode;
};

export function AdminShell({ roleLabel, userLabel, nav, signOut, children }: ShellProps) {
  const path = usePathname();
  return (
    <div className="min-h-screen bg-cream-100 font-ui">
      <header className="flex flex-wrap items-center justify-between gap-3.5 bg-brown-900 px-7 py-3 text-cream">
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
      <div className="flex flex-wrap">
        <nav aria-label="CMS" className="flex min-h-[700px] flex-[0_0_250px] flex-col gap-0.5 self-stretch bg-brown p-3.5 max-md:min-h-0 max-md:flex-[1_1_100%]">
          {nav.map((g) => (
            <div key={g.title} className="mb-2">
              <div className="px-3.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-amber-soft/70">{g.title}</div>
              {g.items.map(({ href, label, icon, exact }) => {
                const Icon = ICONS[icon];
                const on = exact ? path === href : path === href || path.startsWith(href + "/");
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={on ? "page" : undefined}
                    className={cn("flex min-h-10 items-center gap-3 rounded-xl px-3.5 text-[14px]", on ? "bg-amber font-semibold text-ink" : "text-cream-300 hover:bg-brown-900")}
                  >
                    <Icon size={18} strokeWidth={1.8} aria-hidden />
                    {label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <main className="min-w-0 flex-[1_1_640px] p-7 sm:p-8">{children}</main>
      </div>
    </div>
  );
}
