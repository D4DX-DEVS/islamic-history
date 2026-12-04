import "server-only";
import { redirect } from "next/navigation";
import type { AdminRole } from "@prisma/client";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { can, type Capability } from "@/lib/rbac";

const ADMIN_SESSION_MAX_MS = 12 * 60 * 60_000; // CMS sessions expire 12h after sign-in regardless of activity

export type CurrentUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  image: string | null;
  role: AdminRole | null;
  language: "ml" | "en";
  settings: unknown;
  hasPassword: boolean;
};

type UserRow = NonNullable<Awaited<ReturnType<typeof db.user.findUnique>>>;
const toCurrent = (u: UserRow): CurrentUser => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, image: u.image, role: u.adminRole, language: u.language, settings: u.settings, hasPassword: !!u.passwordHash,
});

/** Signed-in user from the DB (never trusts the token for role). Null for guests. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const s = await auth();
  if (!s?.user?.id) return null;
  const u = await db.user.findUnique({ where: { id: s.user.id } });
  return !u || u.deletedAt ? null : toCurrent(u);
}

export async function requireUser(): Promise<CurrentUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/sign-in");
  return u;
}

/** CMS gate: valid session, role present in DB, 2FA enabled, session younger than 12h, optional capability. */
export async function requireAdmin(cap?: Capability): Promise<CurrentUser & { role: AdminRole }> {
  const s = await auth();
  if (!s?.user?.id) redirect("/admin/login");
  const u = await db.user.findUnique({ where: { id: s.user.id } });
  if (!u || u.deletedAt || !u.adminRole || !u.twoFactorEnabled) redirect("/admin/login");
  if (!s.signedInAt || Date.now() - s.signedInAt > ADMIN_SESSION_MAX_MS) redirect("/admin/login?expired=1");
  if (cap && !can(u.adminRole, cap)) redirect("/admin?denied=1");
  return { ...toCurrent(u), role: u.adminRole };
}

/** For server actions: returns the admin actor or null (no redirect), so actions can return typed errors. */
export async function getAdminActor(cap?: Capability): Promise<{ id: string; role: AdminRole } | null> {
  const s = await auth();
  if (!s?.user?.id || !s.signedInAt || Date.now() - s.signedInAt > ADMIN_SESSION_MAX_MS) return null;
  const u = await db.user.findUnique({ where: { id: s.user.id }, select: { id: true, adminRole: true, twoFactorEnabled: true, deletedAt: true } });
  if (!u || u.deletedAt || !u.adminRole || !u.twoFactorEnabled) return null;
  if (cap && !can(u.adminRole, cap)) return null;
  return { id: u.id, role: u.adminRole };
}
