/** Only same-origin /admin paths are allowed as post-login targets (open-redirect protection). */
export function safeAdminNext(next: string | string[] | undefined | null): string {
  const v = Array.isArray(next) ? next[0] : next;
  if (!v || !v.startsWith("/") || v.startsWith("//") || v.includes("\\")) return "/admin";
  if (v !== "/admin" && !v.startsWith("/admin/") && !v.startsWith("/admin?")) return "/admin";
  if (v.startsWith("/admin/login")) return "/admin";
  return v;
}

export type LoginStep = "credentials" | "totp" | "enrol-start" | "enrol-confirm" | "recovery" | "fresh";

export const isSixDigits = (s: string) => /^\d{6}$/.test(s.trim());
