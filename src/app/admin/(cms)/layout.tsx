import { LogOut } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { cookies } from "next/headers";
import { CMS_NAV, NAV_COOKIE } from "@/components/admin/nav";
import type { ProfileLink } from "@/components/admin/top-bar";
import { requireAdmin } from "@/server/session";
import { getHeaderAlerts } from "@/server/cms/header-alerts";
import { SignOutForm } from "@/components/site/sign-out-form";
import { can } from "@/lib/rbac";
import { A } from "@/i18n/strings-admin";

export default async function CmsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  const nav = CMS_NAV
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.cap || can(user.role, i.cap)) }))
    .filter((g) => g.items.length > 0);
  const t = A.en;
  const navCollapsed = (await cookies()).get(NAV_COOKIE)?.value === "collapsed";
  const alerts = await getHeaderAlerts(user.role);
  // Profile menu links: only the admin pages this role can open (each page still enforces its own check).
  const profileLinks: ProfileLink[] = [
    ...(can(user.role, "user.manage") ? [{ href: "/admin/users", label: "Users & roles", icon: "users" as const }] : []),
    ...(can(user.role, "audit.view") ? [{ href: "/admin/audit", label: "Activity history", icon: "audit" as const }] : []),
    ...(can(user.role, "settings.manage") ? [{ href: "/admin/settings", label: "Settings", icon: "settings" as const }] : []),
  ];
  return (
    <AdminShell
      initialCollapsed={navCollapsed}
      roleLabel={t.roles[user.role] ?? user.role}
      userLabel={user.name || user.email || ""}
      contact={user.email || user.phone || undefined}
      alerts={alerts}
      profileLinks={profileLinks}
      nav={nav}
      signOut={
        <SignOutForm
          redirectTo="/admin/login"
          className="flex min-h-11 w-full items-center gap-3 px-4 text-start text-sm font-semibold text-[#7A1F13] hover:bg-cream-200 focus-visible:bg-cream-200 focus-visible:outline-none disabled:cursor-wait disabled:opacity-70"
        >
          <LogOut size={17} aria-hidden />
          {t.shell.signOut}
        </SignOutForm>
      }
    >
      {children}
    </AdminShell>
  );
}
