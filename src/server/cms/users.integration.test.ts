import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// guard.ts pulls in next-auth via session.ts, which cannot load outside Next; the core functions never call it.
vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));

import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { passwordSchema } from "@/lib/auth-schemas";
import { createCmsUser, generateTempPassword, getUserSafe, listUsers, resetUserTwoFactor, setUserActive, setUserRole, wouldRemoveLastSuperAdmin } from "./users";
import type { CmsActor } from "./guard";

const RUN = `ittu${Date.now()}`;
const em = (n: string) => `${RUN}-${n}@example.test`;
const PW = "Sup3rSecretPass";
let sa: CmsActor, other: CmsActor, editor: CmsActor;
let victim: string, reader: string;

const mk = (n: string, role: "SUPER_ADMIN" | "CONTENT_EDITOR" | null, extra: object = {}) =>
  db.user.create({ data: { email: em(n), name: `${RUN} ${n}`, adminRole: role, passwordHash: bcrypt.hashSync(PW, 4), twoFactorEnabled: role !== null, twoFactorSecret: role ? "enc:secret" : null, recoveryCodeHashes: role ? ["h1", "h2"] : [], lastTotpStep: role ? 5 : null, ...extra } });

beforeAll(async () => {
  const a = await mk("sa", "SUPER_ADMIN"), b = await mk("sa2", "SUPER_ADMIN"), c = await mk("ed", "CONTENT_EDITOR"), v = await mk("victim", "CONTENT_EDITOR"), r = await mk("reader", null);
  sa = { id: a.id, role: "SUPER_ADMIN" };
  other = { id: b.id, role: "SUPER_ADMIN" };
  editor = { id: c.id, role: "CONTENT_EDITOR" };
  victim = v.id;
  reader = r.id;
});
afterAll(async () => {
  const us = await db.user.findMany({ where: { email: { startsWith: RUN } }, select: { id: true } });
  const ids = us.map((u) => u.id);
  await db.auditLog.deleteMany({ where: { OR: [{ entityId: { in: ids } }, { actorId: { in: ids } }] } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
});

describe("user & role management (FR-99)", () => {
  it("denies every operation to non-Super Admin roles", async () => {
    expect(await setUserRole(editor, victim, "PUBLISHER")).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await createCmsUser(editor, { email: em("x"), name: "", role: "PUBLISHER" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await resetUserTwoFactor(editor, victim, PW)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await setUserActive(editor, victim, false)).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });

  it("changes role, audits it, and blocks self changes", async () => {
    expect(await setUserRole(sa, victim, "TRANSLATOR")).toMatchObject({ ok: true });
    expect((await getUserSafe(victim))?.role).toBe("TRANSLATOR");
    const log = await db.auditLog.findFirstOrThrow({ where: { entityId: victim, action: "user.role" } });
    expect(log).toMatchObject({ actorId: sa.id, detail: { from: "CONTENT_EDITOR", to: "TRANSLATOR" } });
    expect(await setUserRole(sa, sa.id, "PUBLISHER")).toMatchObject({ ok: false, code: "SELF" });
    expect(await setUserRole(sa, sa.id, null)).toMatchObject({ ok: false, code: "SELF" });
    expect(await setUserActive(sa, sa.id, false)).toMatchObject({ ok: false, code: "SELF" });
    expect((await getUserSafe(sa.id))?.role).toBe("SUPER_ADMIN");
  });

  it("grants SUPER_ADMIN only via a Super Admin actor; removing the role clears 2FA state", async () => {
    expect(await setUserRole({ id: editor.id, role: "CONTENT_EDITOR" }, victim, "SUPER_ADMIN")).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await setUserRole(sa, reader, "CONTENT_EDITOR")).toMatchObject({ ok: true, needsPassword: false });
    expect(await setUserRole(sa, reader, null)).toMatchObject({ ok: true });
    const u = await db.user.findUniqueOrThrow({ where: { id: reader } });
    expect(u).toMatchObject({ adminRole: null, twoFactorEnabled: false, twoFactorSecret: null });
  });

  it("last-active-Super-Admin rule", () => {
    expect(wouldRemoveLastSuperAdmin(true, 0)).toBe(true);
    expect(wouldRemoveLastSuperAdmin(true, 1)).toBe(false);
    expect(wouldRemoveLastSuperAdmin(false, 0)).toBe(false);
  });

  it("deactivate / reactivate sets and clears deletedAt, with audit; another Super Admin may be demoted", async () => {
    expect(await setUserActive(sa, victim, false)).toEqual({ ok: true });
    expect((await getUserSafe(victim))?.deleted).toBe(true);
    expect(await setUserRole(sa, victim, "PUBLISHER")).toMatchObject({ ok: false, code: "DEACTIVATED" });
    expect(await setUserActive(sa, victim, false)).toMatchObject({ ok: false, code: "NO_CHANGE" });
    expect(await setUserActive(sa, victim, true)).toEqual({ ok: true });
    expect((await getUserSafe(victim))?.deleted).toBe(false);
    expect(await db.auditLog.count({ where: { entityId: victim, action: { in: ["user.deactivate", "user.reactivate"] } } })).toBe(2);
    expect(await setUserRole(sa, other.id, "CONTENT_EDITOR")).toMatchObject({ ok: true }); // another active Super Admin (the seed admin and sa) remains
  });

  it("creates a CMS user with a one-time policy-compliant temporary password (hashed, never stored plain)", async () => {
    const r = await createCmsUser(sa, { email: em("new"), name: "New Person", role: "PUBLISHER" });
    expect(r).toMatchObject({ ok: true, email: em("new") });
    if (!r.ok) return;
    expect(passwordSchema.safeParse(r.tempPassword).success).toBe(true);
    const u = await db.user.findUniqueOrThrow({ where: { id: r.id } });
    expect(u.adminRole).toBe("PUBLISHER");
    expect(u.twoFactorEnabled).toBe(false); // must enrol at first login
    expect(u.passwordHash).not.toContain(r.tempPassword);
    expect(await bcrypt.compare(r.tempPassword, u.passwordHash!)).toBe(true);
    expect(u.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    const log = await db.auditLog.findFirstOrThrow({ where: { entityId: r.id, action: "user.create" } });
    expect(JSON.stringify(log.detail)).not.toContain(r.tempPassword);
    expect(await createCmsUser(sa, { email: em("new"), name: "", role: "PUBLISHER" })).toMatchObject({ ok: false, code: "EMAIL_EXISTS" });
    expect(await createCmsUser(sa, { email: "nope", name: "", role: "PUBLISHER" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(new Set(Array.from({ length: 20 }, () => generateTempPassword())).size).toBe(20);
  });

  it("resets 2FA only with the actor's own password; clears all secrets; audited", async () => {
    expect(await resetUserTwoFactor(sa, victim, "wrong-password")).toMatchObject({ ok: false, code: "BAD_CONFIRMATION" });
    expect((await db.user.findUniqueOrThrow({ where: { id: victim } })).twoFactorEnabled).toBe(true);
    expect(await resetUserTwoFactor(sa, sa.id, PW)).toMatchObject({ ok: false, code: "SELF" });
    expect(await resetUserTwoFactor(sa, reader, PW)).toMatchObject({ ok: false, code: "NOT_CMS_USER" });
    expect(await resetUserTwoFactor(sa, victim, PW)).toEqual({ ok: true });
    expect(await db.user.findUniqueOrThrow({ where: { id: victim } })).toMatchObject({ twoFactorEnabled: false, twoFactorSecret: null, recoveryCodeHashes: [], lastTotpStep: null });
    expect(await db.auditLog.count({ where: { entityId: victim, action: "user.2fa_reset" } })).toBe(1);
  });

  it("lists with search + role filter, and never exposes secrets", async () => {
    const l = await listUsers({ q: RUN, role: "CONTENT_EDITOR" });
    expect(l.items.length).toBeGreaterThan(0);
    expect(l.items.every((u) => u.role === "CONTENT_EDITOR")).toBe(true);
    const json = JSON.stringify(l.items) + JSON.stringify(await getUserSafe(victim));
    expect(json).not.toMatch(/passwordHash|twoFactorSecret|recoveryCode|\$2[aby]\$/);
    expect((await listUsers({ q: RUN, role: "NONE" })).items.every((u) => u.role === null)).toBe(true);
  });
});

describe("hardening: serializable guard + session revocation", () => {
  it("concurrent demote/deactivate of different super admins completes without throwing (retry on P2034)", async () => {
    const x = await mk("sax", "SUPER_ADMIN"), y = await mk("say", "SUPER_ADMIN");
    const rs = await Promise.all([setUserRole(sa, x.id, "CONTENT_EDITOR"), setUserActive(sa, y.id, false)]);
    for (const r of rs) expect(r.ok === true || (!r.ok && ["LAST_SUPER_ADMIN", "CONFLICT"].includes(r.code))).toBe(true);
    // the seed Super Admin and `sa` always remain, so both must actually have succeeded
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(await db.user.count({ where: { adminRole: "SUPER_ADMIN", deletedAt: null } })).toBeGreaterThanOrEqual(1);
  });
  it("2FA reset sets sessionsValidAfter on the target", async () => {
    const t = await mk("sva", "CONTENT_EDITOR");
    expect((await db.user.findUniqueOrThrow({ where: { id: t.id } })).sessionsValidAfter).toBeNull();
    expect(await resetUserTwoFactor(sa, t.id, PW)).toEqual({ ok: true });
    expect((await db.user.findUniqueOrThrow({ where: { id: t.id } })).sessionsValidAfter).toBeInstanceOf(Date);
  });
});
