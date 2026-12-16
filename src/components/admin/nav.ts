import type { Capability } from "@/lib/rbac";

// Single source of truth for CMS routes. `cap` = capability required to SEE the item (pages must still enforce it server-side).
export type NavIcon =
  | "dashboard" | "articles" | "books" | "eras" | "people" | "events" | "places" | "dynasties" | "references" | "glossary" | "timeline" | "maps"
  | "media" | "quizzes" | "paths" | "notifications" | "banners" | "reports" | "analytics" | "users" | "audit" | "settings";

export type NavItem = { href: string; label: string; icon: NavIcon; cap?: Capability; exact?: boolean };
export type NavGroup = { title: string; items: NavItem[] };

/** Cookie that remembers a collapsed CMS sidebar ("collapsed" | "open"); read by the CMS layout so a reload shows no flash. */
export const NAV_COOKIE = "cms_nav";

export const CMS_NAV: NavGroup[] = [
  { title: "Overview", items: [{ href: "/admin", label: "Dashboard", icon: "dashboard", exact: true }, { href: "/admin/analytics", label: "Analytics", icon: "analytics", cap: "analytics.view" }] },
  { title: "Content", items: [
    { href: "/admin/articles", label: "Articles", icon: "articles" },
    { href: "/admin/books", label: "Books", icon: "books" },
    { href: "/admin/eras", label: "Eras", icon: "eras" },
    { href: "/admin/topics", label: "Topics", icon: "eras" },
    { href: "/admin/people", label: "People", icon: "people" },
    { href: "/admin/events", label: "Events", icon: "events" },
    { href: "/admin/places", label: "Places", icon: "places" },
    { href: "/admin/dynasties", label: "Dynasties", icon: "dynasties" },
    { href: "/admin/references", label: "References & books", icon: "references" },
    { href: "/admin/glossary", label: "Glossary", icon: "glossary" },
    { href: "/admin/timeline", label: "Timeline items", icon: "timeline" },
    { href: "/admin/maps", label: "Maps & markers", icon: "maps" },
  ] },
  { title: "Learning & media", items: [
    { href: "/admin/quizzes", label: "Quizzes", icon: "quizzes", cap: "quiz.manage" },
    { href: "/admin/paths", label: "Learning paths", icon: "paths", cap: "quiz.manage" },
    { href: "/admin/media", label: "Media library", icon: "media", cap: "media.manage" },
  ] },
  { title: "Engagement", items: [
    { href: "/admin/notifications", label: "Notifications", icon: "notifications", cap: "notification.send" },
    { href: "/admin/banners", label: "Home banners", icon: "banners", cap: "notification.send" },
    { href: "/admin/reports", label: "Error reports", icon: "reports", cap: "report.manage" },
  ] },
  { title: "Administration", items: [
    { href: "/admin/users", label: "Users & roles", icon: "users", cap: "user.manage" },
    { href: "/admin/audit", label: "Audit log", icon: "audit", cap: "audit.view" },
    { href: "/admin/settings", label: "Settings", icon: "settings", cap: "settings.manage" },
  ] },
];
