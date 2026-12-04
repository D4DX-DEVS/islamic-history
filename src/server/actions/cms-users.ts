"use server";
import { revalidatePath } from "next/cache";
import { withAdmin } from "../cms/guard";
import { createCmsUser, resetUserTwoFactor, setUserActive, setUserRole } from "../cms/users";
import type { CmsRole } from "@/components/admin/users/schema";

export async function setUserRoleAction(userId: string, role: CmsRole | null) {
  const r = await withAdmin("user.manage", (a) => setUserRole(a, String(userId), role));
  if (r.ok) revalidatePath("/admin/users");
  return r;
}
export async function createCmsUserAction(input: unknown) {
  const r = await withAdmin("user.manage", (a) => createCmsUser(a, input));
  if (r.ok) revalidatePath("/admin/users");
  return r; // contains the one-time temporary password: the client shows it once and never persists it
}
export async function resetUserTwoFactorAction(userId: string, password: string) {
  const r = await withAdmin("user.manage", (a) => resetUserTwoFactor(a, String(userId), String(password)));
  if (r.ok) revalidatePath("/admin/users");
  return r;
}
export async function setUserActiveAction(userId: string, active: boolean) {
  const r = await withAdmin("user.manage", (a) => setUserActive(a, String(userId), !!active));
  if (r.ok) revalidatePath("/admin/users");
  return r;
}
