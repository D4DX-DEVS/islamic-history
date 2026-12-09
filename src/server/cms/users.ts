import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { AdminRole, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { passwordSchema } from "@/lib/auth-schemas";
import { failureLimiter } from "../rate-limit";
import { CMS_ROLES, createCmsUserSchema, type CmsRole } from "@/components/admin/users/schema";
import { cmsFail, writeAudit, type CmsActor, type CmsResult } from "./guard";

// Users & roles (FR-99). Only Super Admin holds user.manage. NEVER return passwordHash / 2FA secret / recovery hashes: all reads use SAFE_SELECT.
const PAGE_SIZE = 20;
const BCRYPT_COST = 12;
const deny = (a: CmsActor) => (can(a.role, "user.manage") ? null : cmsFail("FORBIDDEN", "Only a Super Admin can manage users and roles."));

const SAFE_SELECT = { id: true, name: true, email: true, phone: true, adminRole: true, createdAt: true, deletedAt: true, twoFactorEnabled: true, passwordHash: true } satisfies Prisma.UserSelect;
export type SafeUser = {
  id: string; name: string | null; email: string | null; phone: string | null; role: AdminRole | null; createdAt: Date;
  deleted: boolean; twoFactorEnabled: boolean; hasPassword: boolean;
};
const toSafe = (u: Prisma.UserGetPayload<{ select: typeof SAFE_SELECT }>): SafeUser => ({
  id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.adminRole, createdAt: u.createdAt, deleted: !!u.deletedAt, twoFactorEnabled: u.twoFactorEnabled, hasPassword: !!u.passwordHash,
});

export async function listUsers(p: { q?: string; role?: string; status?: "active" | "deactivated"; page?: number }) {
  const q = p.q?.trim();
  const where: Prisma.UserWhereInput = {
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
    ...(p.role === "NONE" ? { adminRole: null } : p.role === "CMS" ? { adminRole: { not: null } } : p.role && (CMS_ROLES as readonly string[]).includes(p.role) ? { adminRole: p.role as AdminRole } : {}),
    ...(p.status === "active" ? { deletedAt: null } : p.status === "deactivated" ? { deletedAt: { not: null } } : {}),
  };
  const page = Math.max(1, p.page ?? 1);
  const [total, rows] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: SAFE_SELECT }),
  ]);
  return { items: rows.map(toSafe), total, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getUserSafe(id: string): Promise<SafeUser | null> {
  const u = await db.user.findUnique({ where: { id }, select: SAFE_SELECT });
  return u ? toSafe(u) : null;
}

/** True when removing/deactivating `target` would leave no active Super Admin (pure; `others` = active super admins except the target). */
export const wouldRemoveLastSuperAdmin = (targetIsActiveSuperAdmin: boolean, others: number) => targetIsActiveSuperAdmin && others < 1;
const othersActiveSuperAdmins = (tx: Prisma.TransactionClient, excludeId: string) => tx.user.count({ where: { adminRole: "SUPER_ADMIN", deletedAt: null, id: { not: excludeId } } });

/** Transaction in which every Super-Admin change first writes one shared lock document. MongoDB transactions are snapshot-isolated,
 *  so two concurrent demotions would otherwise not conflict; the shared write makes the second one fail with a write conflict (P2034),
 *  which is retried once, so they cannot both pass the last-Super-Admin check. */
const SUPER_ADMIN_LOCK = "__lock.superAdmins"; // not a setting key: resolveSettings() ignores it
async function serializable<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T | "RETRY_FAILED"> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const at = new Date().toISOString();
        await tx.appSetting.upsert({ where: { key: SUPER_ADMIN_LOCK }, create: { key: SUPER_ADMIN_LOCK, value: { at } }, update: { value: { at } } });
        return fn(tx);
      });
    }
    catch (e) { if ((e as { code?: string })?.code !== "P2034") throw e; }
  }
  return "RETRY_FAILED";
}
const busy = () => cmsFail("CONFLICT", "Another change was in progress. Please try again.");

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"; // no look-alike characters
const LIMIT = Math.floor(256 / ALPHABET.length) * ALPHABET.length;
/** 16-char one-time password from crypto.randomBytes (rejection sampling, no modulo bias). Always has a letter and a digit. */
export function generateTempPassword(length = 16): string {
  for (;;) {
    let out = "";
    while (out.length < length) for (const b of randomBytes(length * 2)) if (b < LIMIT && out.length < length) out += ALPHABET[b % ALPHABET.length];
    if (passwordSchema.safeParse(out).success) return out;
  }
}

export async function setUserRole(actor: CmsActor, userId: string, role: CmsRole | null): Promise<CmsResult<{ needsPassword: boolean }>> {
  const d = deny(actor);
  if (d) return d;
  if (role !== null && !(CMS_ROLES as readonly string[]).includes(role)) return cmsFail("VALIDATION", "Unknown role.");
  if (actor.id === userId) return cmsFail("SELF", "You cannot change your own role.");
  if (role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") return cmsFail("FORBIDDEN", "Only a Super Admin can grant the Super Admin role.");
  const u = await db.user.findUnique({ where: { id: userId }, select: SAFE_SELECT });
  if (!u) return cmsFail("NOT_FOUND", "User not found.");
  if (u.deletedAt) return cmsFail("DEACTIVATED", "Reactivate this user before changing their role.");
  if (u.adminRole === role) return cmsFail("NO_CHANGE", "The user already has that role.");
  const done = await serializable(async (tx) => {
    if (role !== "SUPER_ADMIN" && wouldRemoveLastSuperAdmin(u.adminRole === "SUPER_ADMIN", await othersActiveSuperAdmins(tx, u.id))) return "LAST" as const;
    await tx.user.update({
      where: { id: u.id },
      data: role === null ? { adminRole: null, twoFactorEnabled: false, twoFactorSecret: null, lastTotpStep: null, recoveryCodeHashes: [] } : { adminRole: role },
    });
    return "OK" as const;
  });
  if (done === "RETRY_FAILED") return busy();
  if (done === "LAST") return cmsFail("LAST_SUPER_ADMIN", "At least one active Super Admin must remain.");
  await writeAudit(actor, "user.role", "User", u.id, { from: u.adminRole, to: role });
  return { ok: true, needsPassword: role !== null && !u.passwordHash };
}

export async function createCmsUser(actor: CmsActor, raw: unknown): Promise<CmsResult<{ id: string; email: string; tempPassword: string }>> {
  const d = deny(actor);
  if (d) return d;
  const p = createCmsUserSchema.safeParse(raw);
  if (!p.success) return cmsFail("VALIDATION", p.error.issues[0]?.message ?? "Invalid input.");
  if (p.data.role === "SUPER_ADMIN" && actor.role !== "SUPER_ADMIN") return cmsFail("FORBIDDEN", "Only a Super Admin can grant the Super Admin role.");
  if (await db.user.findUnique({ where: { email: p.data.email }, select: { id: true } })) return cmsFail("EMAIL_EXISTS", "An account with this email already exists. Open it in the list and change its role instead.");
  const tempPassword = generateTempPassword();
  const u = await db.user.create({
    data: { email: p.data.email, name: p.data.name || null, adminRole: p.data.role, passwordHash: await bcrypt.hash(tempPassword, BCRYPT_COST), twoFactorEnabled: false },
    select: { id: true },
  });
  await writeAudit(actor, "user.create", "User", u.id, { email: p.data.email, role: p.data.role });
  return { ok: true, id: u.id, email: p.data.email, tempPassword }; // shown ONCE by the UI; only the bcrypt hash is stored
}

export async function resetUserTwoFactor(actor: CmsActor, userId: string, confirmPassword: string): Promise<CmsResult> {
  const d = deny(actor);
  if (d) return d;
  if (actor.id === userId) return cmsFail("SELF", "You cannot reset your own 2FA here.");
  const limiter = failureLimiter(`cms-2fa-reset:${actor.id}`, 5, 15 * 60_000);
  if (!limiter.allowed()) return cmsFail("RATE_LIMITED", "Too many wrong passwords. Try again in 15 minutes.");
  const me = await db.user.findUnique({ where: { id: actor.id }, select: { passwordHash: true } });
  if (!confirmPassword || !me?.passwordHash || !(await bcrypt.compare(confirmPassword, me.passwordHash))) {
    limiter.hit();
    return cmsFail("BAD_CONFIRMATION", "Your password is incorrect.");
  }
  limiter.reset();
  const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, adminRole: true } });
  if (!u) return cmsFail("NOT_FOUND", "User not found.");
  if (!u.adminRole) return cmsFail("NOT_CMS_USER", "This user has no CMS role, so there is no CMS 2FA to reset.");
  await db.user.update({ where: { id: u.id }, data: { twoFactorSecret: null, twoFactorEnabled: false, recoveryCodeHashes: [], lastTotpStep: null, sessionsValidAfter: new Date() } }); // also revokes that user's existing JWT sessions
  await writeAudit(actor, "user.2fa_reset", "User", u.id);
  return { ok: true };
}

export async function setUserActive(actor: CmsActor, userId: string, active: boolean): Promise<CmsResult> {
  const d = deny(actor);
  if (d) return d;
  if (actor.id === userId) return cmsFail("SELF", "You cannot deactivate your own account.");
  const u = await db.user.findUnique({ where: { id: userId }, select: { id: true, adminRole: true, deletedAt: true } });
  if (!u) return cmsFail("NOT_FOUND", "User not found.");
  if (active === !u.deletedAt) return cmsFail("NO_CHANGE", active ? "The user is already active." : "The user is already deactivated.");
  const done = await serializable(async (tx) => {
    if (!active && wouldRemoveLastSuperAdmin(u.adminRole === "SUPER_ADMIN", await othersActiveSuperAdmins(tx, u.id))) return "LAST" as const;
    await tx.user.update({ where: { id: u.id }, data: { deletedAt: active ? null : new Date() } });
    return "OK" as const;
  });
  if (done === "RETRY_FAILED") return busy();
  if (done === "LAST") return cmsFail("LAST_SUPER_ADMIN", "At least one active Super Admin must remain.");
  await writeAudit(actor, active ? "user.reactivate" : "user.deactivate", "User", u.id);
  return { ok: true };
}
