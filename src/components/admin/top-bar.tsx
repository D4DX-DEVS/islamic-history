"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, FileSearch, Globe2, ScrollText, Search, Settings, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavGroup } from "./nav";
import { PoweredBy } from "@/components/site/powered-by";

// CMS top bar pieces: page search (Ctrl/Cmd+K), work-waiting bell, and the profile menu that now holds the user's
// name and role (the old "Role: …" pill). Colours are the existing CMS brown / cream / amber.

/** Open/close state for a click-to-open panel that closes on outside click and on Escape (focus returns to the button). */
function usePopover() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return { open, setOpen, root, button };
}

const iconBtn =
  "relative grid size-11 shrink-0 place-items-center rounded-xl border border-cream-300/25 text-cream-300 transition-colors hover:bg-brown hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";
const panel = "absolute end-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-cream-300 bg-cream-50 text-ink shadow-[0_18px_40px_rgba(38,21,11,.28)]";
const sectionLabel = "px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.08em] text-brown-500";
const menuItem = "flex min-h-11 items-center gap-3 px-4 text-sm font-medium text-ink hover:bg-cream-200 focus-visible:bg-cream-200 focus-visible:outline-none";

/** Jump to any CMS page the user can open (the nav list, already filtered by role), or search articles by title. */
export function CmsSearch({ nav }: { nav: NavGroup[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const pages = useMemo(() => nav.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title }))), [nav]);
  const term = q.trim().toLowerCase();
  const matches = term ? pages.filter((p) => p.label.toLowerCase().includes(term) || p.group.toLowerCase().includes(term)).slice(0, 6) : pages.slice(0, 6);
  // Last row: search article titles with the Articles page's own `q` filter.
  const results = [
    ...matches.map((p) => ({ key: p.href, label: p.label, hint: p.group, href: p.href, article: false })),
    ...(term ? [{ key: "articles", label: `Search articles for "${q.trim()}"`, hint: "Articles", href: `/admin/articles?q=${encodeURIComponent(q.trim())}`, article: true }] : []),
  ];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onDown); };
  }, []);

  const go = (href: string) => { setOpen(false); setQ(""); input.current?.blur(); router.push(href); };
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && results[active]) { e.preventDefault(); go(results[active].href); }
    else if (e.key === "Escape") { setOpen(false); input.current?.blur(); }
  };

  return (
    <div ref={box} role="search" className="relative w-full">
      <label htmlFor="cms-search" className="sr-only">Search the CMS</label>
      <Search size={16} aria-hidden className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-cream-300/80" />
      <input
        ref={input}
        id="cms-search"
        type="search"
        role="combobox"
        aria-expanded={open}
        aria-controls="cms-search-list"
        aria-autocomplete="list"
        aria-activedescendant={open && results[active] ? `cms-search-${active}` : undefined}
        autoComplete="off"
        value={q}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search"
        className="h-11 w-full rounded-xl border border-cream-300/25 bg-cream-50/10 pe-14 ps-10 text-sm text-cream placeholder:text-cream-300/80 hover:bg-cream-50/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd aria-hidden className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 rounded-md border border-cream-300/25 px-1.5 py-px font-mono text-[10px] text-cream-300/90">Ctrl K</kbd>
      {open && results.length > 0 && (
        <ul id="cms-search-list" role="listbox" aria-label="Search results" className={cn(panel, "w-full min-w-[20rem] py-1.5")}>
          {results.map((r, i) => (
            <li key={r.key} id={`cms-search-${i}`} role="option" aria-selected={i === active}>
              <Link
                href={r.href}
                tabIndex={-1}
                onMouseEnter={() => setActive(i)}
                onClick={(e) => { e.preventDefault(); go(r.href); }}
                className={cn("flex min-h-11 items-center gap-3 px-4 text-sm", i === active ? "bg-cream-200" : "hover:bg-cream-200", r.article && "border-t border-cream-300")}
              >
                {r.article ? <FileSearch size={16} aria-hidden className="shrink-0 text-brown-500" /> : <Search size={16} aria-hidden className="shrink-0 text-brown-500" />}
                <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
                <span className="shrink-0 text-xs text-brown-600">{r.hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export type BellItem = { key: string; label: string; count: number; href: string };

/** Bell with a count badge: work waiting in the editorial queues (and error reports, for roles that handle them). */
export function AlertsMenu({ items }: { items: BellItem[] }) {
  const { open, setOpen, root, button } = usePopover();
  const total = items.reduce((n, i) => n + i.count, 0);
  const waiting = items.filter((i) => i.count > 0);
  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={total ? `Notifications: ${total} items waiting` : "Notifications: nothing waiting"}
        title="Notifications"
        className={iconBtn}
      >
        <Bell size={18} strokeWidth={1.8} aria-hidden />
        {total > 0 && (
          <span aria-hidden className="absolute -end-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full bg-amber px-1 text-[11px] font-bold leading-5 text-ink ring-2 ring-brown-900">
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>
      {open && (
        <div className={cn(panel, "w-80")}>
          <p className="border-b border-cream-300 px-4 py-3 text-sm font-bold">Notifications</p>
          {waiting.length === 0 ? (
            <p className="px-4 py-5 text-sm text-brown-600">You&apos;re all caught up. Nothing is waiting.</p>
          ) : (
            <ul className="py-1.5">
              {waiting.map((i) => (
                <li key={i.key}>
                  <Link href={i.href} onClick={() => setOpen(false)} className={menuItem}>
                    <span className="grid min-w-8 place-items-center rounded-full bg-amber/20 px-2 py-0.5 text-xs font-bold text-brown-500">{i.count}</span>
                    <span className="flex-1">{i.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export type ProfileLink = { href: string; label: string; icon: "users" | "audit" | "settings" };
const LINK_ICONS = { users: Users, audit: ScrollText, settings: Settings };
function LinkIcon({ name }: { name: ProfileLink["icon"] }) {
  const Icon = LINK_ICONS[name];
  return <Icon size={17} aria-hidden className="text-brown-500" />;
}

/** Round avatar (first letter); the menu shows name, role and contact, the user's admin links, View app and Sign out. */
export function ProfileMenu({ name, role, contact, links, signOut }: {
  name: string; role: string; contact?: string; links: ProfileLink[]; signOut?: React.ReactNode;
}) {
  const { open, setOpen, root, button } = usePopover();
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={`Account menu: ${name}, ${role}`}
        title={name}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-amber text-base font-bold text-ink shadow-[0_4px_12px_rgba(229,154,51,.3)] transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
      >
        {initial}
      </button>
      {open && (
        <div className={cn(panel, "w-72")}>
          <div className="border-b border-cream-300 px-4 py-3.5">
            <p className="truncate font-bold" title={name}>{name}</p>
            <p className="mt-0.5"><span className="inline-flex rounded-full bg-amber/25 px-2.5 py-0.5 text-xs font-bold text-brown-500">{role}</span></p>
            {contact && <p className="mt-1 truncate text-sm text-brown-600" title={contact}>{contact}</p>}
          </div>
          {links.length > 0 && (
            <>
              <p className={sectionLabel}>Workspace</p>
              <ul className="pb-1.5">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} onClick={() => setOpen(false)} className={menuItem}>
                      <LinkIcon name={l.icon} />
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="border-t border-cream-300 py-1.5">
            <Link href="/" className={menuItem}><Globe2 size={17} aria-hidden className="text-brown-500" />View app</Link>
          </div>
          {signOut && (
            <div className="border-t border-cream-300">
              <p className={sectionLabel}>Session</p>
              <div className="pb-1.5">{signOut}</div>
            </div>
          )}
          <div className="flex justify-center border-t border-cream-300 bg-cream-100/60 px-4 py-2.5">
            <PoweredBy small className="text-brown-600 hover:text-brown" nameClassName="text-brown" />
          </div>
        </div>
      )}
    </div>
  );
}
