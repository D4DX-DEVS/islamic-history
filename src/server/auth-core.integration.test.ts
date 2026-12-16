// Integration tests (real local MongoDB): registration, password login, mandatory CMS 2FA, replay/recovery codes, OTP, deletion.
import { afterAll, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { beginTotpEnrollment, changePassword, confirmTotpEnrollment, currentTotp, deleteAccount, registerUser, requestOtp, verifyOtp, verifyPasswordLogin } from "./auth-core";
import { decrypt, encrypt, hmac } from "./crypto";
import { normalizePhone } from "@/lib/auth-schemas";

const T = `authit${Date.now()}`;
const email = (n: string) => `${T}-${n}@test.invalid`;
const PW = "Str0ng-Passw0rd!";
let ipN = 0;
const ip = () => `10.9.${Date.now() % 250}.${++ipN % 250}`; // fresh IP per call so rate-limit tests are isolated

afterAll(async () => {
  await db.user.deleteMany({ where: { OR: [{ email: { startsWith: T } }, { phone: { startsWith: "+9199990" } }] } });
  await db.otpCode.deleteMany({ where: { phone: { startsWith: "+9199990" } } });
  await db.$disconnect();
});

describe("crypto + helpers", () => {
  it("encrypt/decrypt round-trips and rejects tampering", () => {
    const c = encrypt("JBSWY3DPEHPK3PXP");
    expect(c).not.toContain("JBSWY3DPEHPK3PXP");
    expect(decrypt(c)).toBe("JBSWY3DPEHPK3PXP");
    expect(() => decrypt(c.slice(0, -4) + "AAAA")).toThrow();
  });
  it("normalises Indian numbers to E.164", () => {
    expect(normalizePhone("98765 43210")).toBe("+919876543210");
    expect(normalizePhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizePhone("12345")).toBeNull();
  });
});

describe("registration + password login", () => {
  it("registers, hashes the password, rejects duplicates and weak passwords", async () => {
    const r = await registerUser({ email: email("a"), password: PW, name: "Test User" }, ip());
    expect(r.ok).toBe(true);
    const u = await db.user.findUniqueOrThrow({ where: { email: email("a") } });
    expect(u.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(u.passwordHash).not.toContain(PW);
    expect(u.adminRole).toBeNull(); // self-registration never grants a CMS role
    expect(await registerUser({ email: email("a"), password: PW }, ip())).toMatchObject({ ok: false, code: "EMAIL_TAKEN" });
    expect(await registerUser({ email: email("b"), password: "short1" }, ip())).toMatchObject({ ok: false, code: "INVALID" });
    expect(await registerUser({ email: email("b"), password: "allletterspassword" }, ip())).toMatchObject({ ok: false, code: "INVALID" });
  });
  it("logs in with the right password only", async () => {
    expect(await verifyPasswordLogin({ email: email("a"), password: PW, ip: ip() })).toMatchObject({ ok: true });
    expect(await verifyPasswordLogin({ email: email("a").toUpperCase(), password: PW, ip: ip() })).toMatchObject({ ok: true });
    expect(await verifyPasswordLogin({ email: email("a"), password: "wrong-password-1", ip: ip() })).toEqual({ ok: false, code: "INVALID_CREDENTIALS" });
    expect(await verifyPasswordLogin({ email: email("nobody"), password: PW, ip: ip() })).toEqual({ ok: false, code: "INVALID_CREDENTIALS" });
  });
  it("locks an account after repeated failures (rate limit)", async () => {
    await registerUser({ email: email("lock"), password: PW }, ip());
    let last: unknown;
    for (let i = 0; i < 10; i++) last = await verifyPasswordLogin({ email: email("lock"), password: "bad-password-9", ip: ip() });
    expect(last).toEqual({ ok: false, code: "RATE_LIMITED" });
    expect(await verifyPasswordLogin({ email: email("lock"), password: PW, ip: ip() })).toEqual({ ok: false, code: "RATE_LIMITED" }); // even the right password
  }, 30_000);
  it("changes password and revokes sessions", async () => {
    const u = await db.user.findUniqueOrThrow({ where: { email: email("a") } });
    await db.session.create({ data: { sessionToken: `${T}-tok`, userId: u.id, expires: new Date(Date.now() + 1e6) } });
    expect(await changePassword({ userId: u.id, current: "nope-nope-nope1", next: "N3w-Passw0rd-xyz" })).toMatchObject({ ok: false, code: "INVALID_CREDENTIALS" });
    expect(await changePassword({ userId: u.id, current: PW, next: "weak" })).toMatchObject({ ok: false, code: "WEAK" });
    expect(await changePassword({ userId: u.id, current: PW, next: "N3w-Passw0rd-xyz" })).toEqual({ ok: true });
    expect(await db.session.count({ where: { userId: u.id } })).toBe(0);
    expect(await verifyPasswordLogin({ email: email("a"), password: "N3w-Passw0rd-xyz", ip: ip() })).toMatchObject({ ok: true });
  });
});

describe("CMS accounts: mandatory 2FA (NFR-08)", () => {
  const e = () => email("cms");
  it("password alone never logs a CMS user in; enrolment is required first", async () => {
    await db.user.create({ data: { email: e(), adminRole: "CONTENT_EDITOR", passwordHash: await bcrypt.hash(PW, 12) } });
    expect(await verifyPasswordLogin({ email: e(), password: PW, ip: ip() })).toEqual({ ok: false, code: "TWO_FACTOR_SETUP_REQUIRED" });
  });
  it("enrols with TOTP, stores the secret encrypted, returns one-time recovery codes", async () => {
    expect(await beginTotpEnrollment({ email: e(), password: "bad-password-77", ip: ip() })).toMatchObject({ ok: false });
    const b = await beginTotpEnrollment({ email: e(), password: PW, ip: ip() });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    expect(b.uri).toContain("otpauth://totp/");
    const row = await db.user.findUniqueOrThrow({ where: { email: e() } });
    expect(row.twoFactorSecret).not.toContain(b.secret); // encrypted at rest
    expect(row.twoFactorEnabled).toBe(false);
    expect(await confirmTotpEnrollment({ email: e(), password: PW, code: "000000", ip: ip() })).toMatchObject({ ok: false, code: "TOTP_INVALID" });
    const c = await confirmTotpEnrollment({ email: e(), password: PW, code: currentTotp(b.secret), ip: ip() });
    expect(c.ok && c.recoveryCodes).toHaveLength(8);
    const after = await db.user.findUniqueOrThrow({ where: { email: e() } });
    expect(after.twoFactorEnabled).toBe(true);
    expect(after.recoveryCodeHashes).toHaveLength(8);
    expect(after.recoveryCodeHashes.join()).not.toContain(c.ok ? c.recoveryCodes[0]! : "x"); // hashed
    expect(await beginTotpEnrollment({ email: e(), password: PW, ip: ip() })).toMatchObject({ ok: false, code: "ALREADY_ENABLED" }); // cannot silently swap factor
    (globalThis as Record<string, unknown>).__rc = c.ok ? c.recoveryCodes : [];
    (globalThis as Record<string, unknown>).__secret = b.secret;
  });
  it("requires a valid code; rejects replay of the same code", async () => {
    const secret = (globalThis as Record<string, unknown>).__secret as string;
    expect(await verifyPasswordLogin({ email: e(), password: PW, ip: ip() })).toEqual({ ok: false, code: "TOTP_REQUIRED" });
    expect(await verifyPasswordLogin({ email: e(), password: PW, totp: "123456", ip: ip() })).toEqual({ ok: false, code: "TOTP_INVALID" });
    // Deterministic timing: pin the clock to the MIDDLE of the time-step consumed by enrolment, so a window rollover mid-test cannot make the code fresh.
    const enrolStep = (await db.user.findUniqueOrThrow({ where: { email: e() } })).lastTotpStep!;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(enrolStep * 30_000 + 15_000);
    // enrolment consumed this time-step; the same code must not log in
    expect(await verifyPasswordLogin({ email: e(), password: PW, totp: currentTotp(secret), ip: ip() })).toEqual({ ok: false, code: "TOTP_INVALID" });
    vi.setSystemTime(enrolStep * 30_000 + 15_000 + 61_000); // two windows later
    const code = currentTotp(secret);
    const ok = await verifyPasswordLogin({ email: e(), password: PW, totp: code, ip: ip() });
    expect(ok).toMatchObject({ ok: true });
    expect(await verifyPasswordLogin({ email: e(), password: PW, totp: code, ip: ip() })).toEqual({ ok: false, code: "TOTP_INVALID" }); // replay
    vi.useRealTimers();
  });
  it("recovery codes work once", async () => {
    const [rc] = (globalThis as Record<string, unknown>).__rc as string[];
    expect(await verifyPasswordLogin({ email: e(), password: PW, totp: rc, ip: ip() })).toMatchObject({ ok: true });
    expect(await verifyPasswordLogin({ email: e(), password: PW, totp: rc, ip: ip() })).toEqual({ ok: false, code: "TOTP_INVALID" });
    expect((await db.user.findUniqueOrThrow({ where: { email: e() } })).recoveryCodeHashes).toHaveLength(7);
  });
  it("non-admin users cannot start CMS enrolment", async () => {
    expect(await beginTotpEnrollment({ email: email("a"), password: "N3w-Passw0rd-xyz", ip: ip() })).toEqual({ ok: false, code: "NOT_ADMIN" });
  });
});

describe("phone OTP (FR-03)", () => {
  const phone = "99990 12345";
  const E164 = "+919999012345";
  it("rejects bad numbers; in dev the code goes to the server log only", async () => {
    expect(await requestOtp("123", ip())).toEqual({ ok: false, code: "INVALID_PHONE" });
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    const r = await requestOtp(phone, ip());
    expect(r).toEqual({ ok: true, delivery: "dev-log" });
    const logged = spy.mock.calls.flat().join(" ");
    spy.mockRestore();
    const code = /\[DEV OTP\] \+919999012345: (\d{6})/.exec(logged)?.[1];
    expect(code).toMatch(/^\d{6}$/);
    expect((await db.otpCode.findFirstOrThrow({ where: { phone: E164 } })).codeHash).not.toContain(code!); // hashed
    (globalThis as Record<string, unknown>).__otp = code;
  });
  it("wrong codes burn attempts; right code signs in once and creates the user", async () => {
    expect(await verifyOtp(phone, "000000", ip())).toEqual({ ok: false, code: "INVALID_CODE" });
    const code = (globalThis as Record<string, unknown>).__otp as string;
    const ok = await verifyOtp(phone, code, ip());
    expect(ok).toMatchObject({ ok: true });
    expect(ok.ok && ok.user.phone).toBe(E164);
    expect(await verifyOtp(phone, code, ip())).toEqual({ ok: false, code: "INVALID_CODE" }); // single use
  });
  it("locks after 5 wrong attempts even with the right code", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    await requestOtp("99990 54321", ip());
    const code = /\+919999054321: (\d{6})/.exec(spy.mock.calls.flat().join(" "))?.[1] ?? "";
    expect(code).toMatch(/^\d{6}$/);
    spy.mockRestore();
    const wrong = code === "111111" ? "222222" : "111111";
    for (let i = 0; i < 5; i++) await verifyOtp("99990 54321", wrong, ip());
    expect(await verifyOtp("99990 54321", code, ip())).toEqual({ ok: false, code: "INVALID_CODE" });
  });
  it("limits OTP requests per phone", async () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => {});
    const res = [];
    for (let i = 0; i < 4; i++) res.push(await requestOtp("99990 77777", ip()));
    spy.mockRestore();
    expect(res[3]).toEqual({ ok: false, code: "RATE_LIMITED" });
  });
});

describe("account deletion (FR-06)", () => {
  it("requires the password; removes the user and their data", async () => {
    await registerUser({ email: email("del"), password: PW }, ip());
    const u = await db.user.findUniqueOrThrow({ where: { email: email("del") } });
    const art = await db.article.findFirstOrThrow({ where: { status: "PUBLISHED" } });
    await db.bookmark.create({ data: { userId: u.id, target: "ARTICLE", articleId: art.id } });
    await db.feedback.create({ data: { userId: u.id, kind: "GENERAL", comment: `${T} keep-row-test` } });
    expect(await deleteAccount({ userId: u.id, password: "wrong-password-1" })).toEqual({ ok: false, code: "BAD_CONFIRMATION" });
    expect(await deleteAccount({ userId: u.id, password: PW })).toEqual({ ok: true });
    expect(await db.user.findUnique({ where: { id: u.id } })).toBeNull();
    expect(await db.bookmark.count({ where: { userId: u.id } })).toBe(0);
    const fb = await db.feedback.findFirst({ where: { comment: `${T} keep-row-test` } });
    expect(fb?.userId).toBeNull(); // feedback kept anonymously
    await db.feedback.deleteMany({ where: { comment: { startsWith: T } } });
  });
  it("refuses to delete CMS accounts", async () => {
    const u = await db.user.findUniqueOrThrow({ where: { email: email("cms") } });
    expect(await deleteAccount({ userId: u.id, password: PW })).toEqual({ ok: false, code: "ADMIN_ACCOUNT" });
  });
});

describe("login limiter reserves before bcrypt (parallel guesses)", () => {
  it("12 parallel wrong passwords: at most 8 get INVALID_CREDENTIALS, the rest RATE_LIMITED", async () => {
    await db.user.create({ data: { email: email("par"), passwordHash: bcrypt.hashSync(PW, 4) } });
    const rs = await Promise.all(Array.from({ length: 12 }, () => verifyPasswordLogin({ email: email("par"), password: "wrong-password-1", ip: ip() })));
    const invalid = rs.filter((r) => !r.ok && r.code === "INVALID_CREDENTIALS").length;
    const limited = rs.filter((r) => !r.ok && r.code === "RATE_LIMITED").length;
    expect(invalid).toBeLessThanOrEqual(8);
    expect(invalid + limited).toBe(12);
    expect(limited).toBeGreaterThanOrEqual(4);
  }, 30_000);
  it("successful logins never consume the budget", async () => {
    await db.user.create({ data: { email: email("ok"), passwordHash: bcrypt.hashSync(PW, 4) } });
    const sameIp = ip();
    for (let i = 0; i < 12; i++) expect(await verifyPasswordLogin({ email: email("ok"), password: PW, ip: sameIp })).toMatchObject({ ok: true });
    const rs = await Promise.all(Array.from({ length: 6 }, () => verifyPasswordLogin({ email: email("ok"), password: PW, ip: sameIp })));
    expect(rs.every((r) => r.ok)).toBe(true);
    // and the full 8-failure budget is still available afterwards
    for (let i = 0; i < 8; i++) expect(await verifyPasswordLogin({ email: email("ok"), password: "wrong-password-1", ip: ip() })).toEqual({ ok: false, code: "INVALID_CREDENTIALS" });
    expect(await verifyPasswordLogin({ email: email("ok"), password: "wrong-password-1", ip: ip() })).toEqual({ ok: false, code: "RATE_LIMITED" });
  }, 30_000);
});

describe("atomic 2FA consumption", () => {
  const mkCms = async (n: string, extra: object) => {
    const { generateSecret } = await import("otplib");
    const secret = generateSecret();
    const u = await db.user.create({ data: { email: email(n), adminRole: "CONTENT_EDITOR", passwordHash: bcrypt.hashSync(PW, 4), twoFactorEnabled: true, twoFactorSecret: encrypt(secret), ...extra } });
    return { u, secret };
  };
  it("the same TOTP code used by two parallel logins succeeds exactly once", async () => {
    const { secret } = await mkCms("totp-race", { lastTotpStep: null });
    const code = currentTotp(secret);
    const rs = await Promise.all([0, 1, 2].map(() => verifyPasswordLogin({ email: email("totp-race"), password: PW, totp: code, ip: ip() })));
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect(rs.filter((r) => !r.ok && r.code === "TOTP_INVALID")).toHaveLength(2);
  });
  it("the same recovery code used by two parallel logins succeeds exactly once", async () => {
    const rc = "ABCDE12345", other = "FFFFF00000";
    const { u } = await mkCms("rc-race", {});
    await db.user.update({ where: { id: u.id }, data: { recoveryCodeHashes: [hmac(`recovery:${u.id}:${rc}`), hmac(`recovery:${u.id}:${other}`)] } });
    const rs = await Promise.all([0, 1, 2].map(() => verifyPasswordLogin({ email: email("rc-race"), password: PW, totp: rc, ip: ip() })));
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect((await db.user.findUniqueOrThrow({ where: { id: u.id } })).recoveryCodeHashes).toEqual([hmac(`recovery:${u.id}:${other}`)]);
  });
});

describe("password change revokes older JWT sessions", () => {
  it("sets sessionsValidAfter", async () => {
    await db.user.create({ data: { email: email("sva"), passwordHash: bcrypt.hashSync(PW, 4) } });
    const u = await db.user.findUniqueOrThrow({ where: { email: email("sva") } });
    expect(u.sessionsValidAfter).toBeNull();
    const before = Date.now();
    expect(await changePassword({ userId: u.id, current: PW, next: "N3w-Passw0rd-xyz" })).toEqual({ ok: true });
    const after = await db.user.findUniqueOrThrow({ where: { id: u.id } });
    expect(after.sessionsValidAfter!.getTime()).toBeGreaterThanOrEqual(before - 5);
    expect(after.sessionsValidAfter!.getTime()).toBeLessThanOrEqual(Date.now() + 5);
  });
});
