import { LogOut } from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { cookies } from "next/headers";
import { CMS_NAV, NAV_COOKIE } from "@/components/admin/nav";
import { requireAdmin } from "@/server/session";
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
  return (
    <AdminShell
      initialCollapsed={navCollapsed}
      roleLabel={t.roles[user.role] ?? user.role}
      userLabel={user.name || user.email || ""}
      nav={nav}
      signOut={
        <SignOutForm>
          <button type="submit" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-cream-300/40 px-3.5 text-sm font-semibold hover:bg-brown focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">
            <LogOut size={14} aria-hidden />
            {t.shell.signOut}
          </button>
        </SignOutForm>
      }
    >
      {children}
    </AdminShell>
  );
}
