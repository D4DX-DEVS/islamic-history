import "server-only";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { generateSecret, generateSync, generateURI, verifySync } from "otplib";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { normalizePhone, registerSchema } from "@/lib/auth-schemas";
import { findClockSkew } from "@/lib/totp-skew";
import { decrypt, encrypt, hmac, safeEqual } from "./crypto";
import { failureLimiter, rateLimit } from "./rate-limit";
import { sendSms, SmsNotConfiguredError } from "./sms";

// Pure(ish) authentication logic with no Next.js dependency so it can be integration-tested.
// Auth.js (src/auth.ts) only wires these functions into providers.

const BCRYPT_COST = 12;
let dummy: string | undefined;
const DUMMY_HASH = () => (dummy ??= bcrypt.hashSync("not-a-real-password", BCRYPT_COST)); // real hash, compared when the user does not exist (constant timing)

export type AuthFail = { ok: false; code: "INVALID_CREDENTIALS" | "RATE_LIMITED" | "TOTP_REQUIRED" | "TOTP_INVALID" | "TWO_FACTOR_SETUP_REQUIRED" | "ACCOUNT_DISABLED" };
export type AuthOk = { ok: true; user: User };

// ───────────── registration ─────────────
export async function registerUser(raw: unknown, ip: string): Promise<{ ok: true; userId: string } | { ok: false; code: "INVALID" | "EMAIL_TAKEN" | "RATE_LIMITED"; message?: string }> {
  if (!rateLimit(`register:${ip}`, 10, 60 * 60_000)) return { ok: false, code: "RATE_LIMITED" };
  const p = registerSchema.safeParse(raw);
  if (!p.success) return { ok: false, code: "INVALID", message: p.error.issues[0]?.message };
  const exists = await db.user.findUnique({ where: { email: p.data.email }, select: { id: true } });
  if (exists) return { ok: false, code: "EMAIL_TAKEN" };
  const u = await db.user.create({ data: { email: p.data.email, name: p.data.name, passwordHash: await bcrypt.hash(p.data.password, BCRYPT_COST) } });
  return { ok: true, userId: u.id };
}

// ───────────── password (+ TOTP for CMS roles) ─────────────
/** Decrypts the stored TOTP secret; null if it cannot be read (e.g. SESSION_SECRET changed since it was stored). Never logs the secret. */
function readSecret(user: User): string | null {
  if (!user.twoFactorSecret) return null;
  try { return decrypt(user.twoFactorSecret); }
  catch { console.error(`[2fa] stored secret for user ${user.id} cannot be decrypted (was SESSION_SECRET changed?). The user must re-enrol.`); return null; }
}

/** Verifies a TOTP code and returns its time-step (not yet consumed), or null. Window: current 30 s step +/- 1 step (unchanged). */
function checkTotp(user: User, code: string): number | null {
  const secret = readSecret(user);
  if (!secret) return null;
  const r = verifySync({ secret, token: code, strategy: "totp", epochTolerance: 30 });
  if (!r.valid) return null;
  const step = (r as { timeStep?: number }).timeStep;
  if (typeof step === "number") {
    if (user.lastTotpStep != null && step <= user.lastTotpStep) return null; // replay
    return step;
  }
  return Math.floor(Date.now() / 30_000);
}

/** Atomically claims a TOTP step: exactly one of several parallel logins with the same code wins. */
async function consumeTotpStep(userId: string, step: number): Promise<boolean> {
  const r = await db.user.updateMany({ where: { id: userId, OR: [{ lastTotpStep: null }, { lastTotpStep: { lt: step } }] }, data: { lastTotpStep: step } });
  return r.count === 1;
}

export async function verifyPasswordLogin(input: { email: string; password: string; totp?: string; ip: string }): Promise<AuthOk | AuthFail> {
  const email = input.email.trim().toLowerCase();
  const byIp = failureLimiter(`login-ip:${input.ip}`, 30, 10 * 60_000), byAcct = failureLimiter(`login-acct:${email}`, 8, 15 * 60_000);
  if (!byIp.allowed() || !byAcct.allowed()) return { ok: false, code: "RATE_LIMITED" };
  // Reserve the attempt BEFORE the slow bcrypt compare so parallel guesses cannot all pass the check; give it back on success.
  byIp.hit(); byAcct.hit();
  const release = () => { byIp.release(); byAcct.release(); };
  const fail = <C extends AuthFail["code"]>(code: C): { ok: false; code: C } => ({ ok: false, code }); // reservation stays = failure counted

  const user = await db.user.findUnique({ where: { email } });
  const hash = user?.passwordHash ?? DUMMY_HASH();
  const pwOk = await bcrypt.compare(input.password, hash); // always run, so timing does not reveal account existence
  if (!user || !user.passwordHash || !pwOk) return fail("INVALID_CREDENTIALS");
  if (user.deletedAt) return fail("ACCOUNT_DISABLED");

  if (user.adminRole) {
    // NFR-08: two-factor is mandatory for every CMS role.
    if (!user.twoFactorEnabled) { release(); return { ok: false, code: "TWO_FACTOR_SETUP_REQUIRED" }; }
    const code = input.totp?.trim();
    if (!code) { release(); return { ok: false, code: "TOTP_REQUIRED" }; } // asking for the code is not a failed attempt
    if (/^\d{6}$/.test(code)) {
      const step = checkTotp(user, code);
      if (step === null || !(await consumeTotpStep(user.id, step))) {
        logSkewForOperators(user, code); // server log only: the response stays a generic TOTP_INVALID (no oracle for attackers)
        return fail("TOTP_INVALID");
      }
    } else if (!(await consumeRecoveryCode(user, code))) {
      return fail("TOTP_INVALID");
    }
  }
  release();
  return { ok: true, user };
}

// ───────────── 2FA enrolment (CMS roles) ─────────────
async function verifyPasswordOnly(email: string, password: string, ip: string): Promise<User | null> {
  const e = email.trim().toLowerCase();
  const byIp = failureLimiter(`login-ip:${ip}`, 30, 10 * 60_000), byAcct = failureLimiter(`login-acct:${e}`, 8, 15 * 60_000);
  if (!byIp.allowed() || !byAcct.allowed()) return null;
  byIp.hit(); byAcct.hit(); // reserve before the slow compare (see verifyPasswordLogin)
  const user = await db.user.findUnique({ where: { email: e } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH());
  if (user && user.passwordHash && ok && !user.deletedAt) { byIp.release(); byAcct.release(); return user; }
  return null;
}

/** If a rejected code matches a window far from now, tell the OPERATOR (server log) that clocks disagree. Never sent to the client at login. */
function logSkewForOperators(user: User, code: string) {
  const secret = readSecret(user);
  const skew = secret ? findClockSkew(secret, code.trim(), Date.now()) : null;
  if (skew !== null) console.warn(`[2fa] rejected code for user ${user.id} matches a window ${skew > 0 ? "+" : ""}${skew}s from this server clock: clock skew between the authenticator device and this server. Sync the server clock (NTP).`);
}

/** A pending (not yet confirmed) secret is reused for this long so a page refresh or a second click on Start does not silently replace the secret the user already scanned. */
const PENDING_SECRET_TTL_MS = 15 * 60_000;

export async function beginTotpEnrollment(input: { email: string; password: string; ip: string }): Promise<{ ok: true; secret: string; uri: string } | { ok: false; code: "INVALID_CREDENTIALS" | "NOT_ADMIN" | "ALREADY_ENABLED" }> {
  const user = await verifyPasswordOnly(input.email, input.password, input.ip);
  if (!user) return { ok: false, code: "INVALID_CREDENTIALS" };
  if (!user.adminRole) return { ok: false, code: "NOT_ADMIN" };
  if (user.twoFactorEnabled) return { ok: false, code: "ALREADY_ENABLED" }; // cannot silently replace an active factor
  const pending = readSecret(user);
  const reusable = pending && Date.now() - user.updatedAt.getTime() < PENDING_SECRET_TTL_MS;
  const secret = reusable ? pending : generateSecret();
  if (!reusable) await db.user.update({ where: { id: user.id }, data: { twoFactorSecret: encrypt(secret), twoFactorEnabled: false } });
  return { ok: true, secret, uri: generateURI({ strategy: "totp", issuer: "Islamic History CMS", label: user.email ?? user.id, secret }) };
}

const newRecoveryCodes = () => Array.from({ length: 8 }, () => crypto.randomBytes(5).toString("hex").toUpperCase()); // 10 hex chars each

export async function confirmTotpEnrollment(input: { email: string; password: string; code: string; ip: string }): Promise<{ ok: true; recoveryCodes: string[] } | { ok: false; code: "INVALID_CREDENTIALS" | "TOTP_INVALID" | "NOT_STARTED" | "CLOCK_SKEW"; skewSeconds?: number }> {
  const user = await verifyPasswordOnly(input.email, input.password, input.ip);
  if (!user || !user.adminRole) return { ok: false, code: "INVALID_CREDENTIALS" };
  if (user.twoFactorEnabled || !user.twoFactorSecret) return { ok: false, code: "NOT_STARTED" };
  if (checkTotp(user, input.code.trim()) === null) {
    // Enrolment only (password already proven, factor not active yet): if the code is right for a time far from this server's clock, say so.
    const secret = readSecret(user);
    const skew = secret ? findClockSkew(secret, input.code.trim(), Date.now()) : null;
    if (skew !== null) return { ok: false, code: "CLOCK_SKEW", skewSeconds: skew };
    return { ok: false, code: "TOTP_INVALID" };
  }
  const codes = newRecoveryCodes();
  await db.user.update({ where: { id: user.id }, data: { twoFactorEnabled: true, lastTotpStep: Math.floor(Date.now() / 30_000), recoveryCodeHashes: codes.map((c) => hmac(`recovery:${user.id}:${c}`)) } });
  return { ok: true, recoveryCodes: codes }; // shown once; only hashes are stored
}

async function consumeRecoveryCode(user: User, code: string): Promise<boolean> {
  const h = hmac(`recovery:${user.id}:${code.trim().toUpperCase()}`);
  const idx = user.recoveryCodeHashes.findIndex((x) => safeEqual(x, h));
  if (idx < 0) return false;
  const remaining = user.recoveryCodeHashes.filter((_, i) => i !== idx);
  // Compare-and-swap on the array we read: of two parallel uses of the same code only one update matches.
  const r = await db.user.updateMany({ where: { id: user.id, recoveryCodeHashes: { equals: user.recoveryCodeHashes } }, data: { recoveryCodeHashes: remaining } }); // one-time use
  return r.count === 1;
}

/** Test/helper: current valid TOTP for a secret. */
export const currentTotp = (secret: string) => generateSync({ secret, strategy: "totp" });

// ───────────── phone OTP (FR-03) ─────────────
const OTP_TTL_MS = 5 * 60_000;

export async function requestOtp(rawPhone: string, ip: string): Promise<{ ok: true; delivery: "sent" | "dev-log" } | { ok: false; code: "INVALID_PHONE" | "RATE_LIMITED" | "SMS_NOT_CONFIGURED" }> {
  const phone = normalizePhone(rawPhone);
  if (!phone) return { ok: false, code: "INVALID_PHONE" };
  if (!rateLimit(`otp-ip:${ip}`, 10, 60 * 60_000) || !rateLimit(`otp-phone:${phone}`, 3, 10 * 60_000)) return { ok: false, code: "RATE_LIMITED" };
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  let delivery: "sent" | "dev-log";
  try { delivery = await sendSms(phone, `Islamic History: your code is ${code}. Valid 5 minutes.`, code); }
  catch (e) { if (e instanceof SmsNotConfiguredError) return { ok: false, code: "SMS_NOT_CONFIGURED" }; throw e; }
  await db.otpCode.deleteMany({ where: { phone } }); // only the latest code is valid
  await db.otpCode.create({ data: { phone, codeHash: hmac(`otp:${phone}:${code}`), expiresAt: new Date(Date.now() + OTP_TTL_MS) } });
  return { ok: true, delivery };
}

export async function verifyOtp(rawPhone: string, code: string, ip: string): Promise<AuthOk | { ok: false; code: "INVALID_CODE" | "RATE_LIMITED" }> {
  const phone = normalizePhone(rawPhone);
  if (!phone || !/^\d{6}$/.test(code)) return { ok: false, code: "INVALID_CODE" };
  if (!rateLimit(`otpv-ip:${ip}`, 30, 10 * 60_000)) return { ok: false, code: "RATE_LIMITED" };
  const row = await db.otpCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } });
  if (!row || row.expiresAt < new Date() || row.attempts >= 5) return { ok: false, code: "INVALID_CODE" };
  if (!safeEqual(row.codeHash, hmac(`otp:${phone}:${code}`))) {
    await db.otpCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, code: "INVALID_CODE" };
  }
  await db.otpCode.deleteMany({ where: { phone } }); // single use
  const user = (await db.user.findUnique({ where: { phone } })) ?? (await db.user.create({ data: { phone } }));
  if (user.deletedAt) return { ok: false, code: "INVALID_CODE" };
  return { ok: true, user };
}

// ───────────── account deletion (FR-06) ─────────────
export async function deleteAccount(input: { userId: string; password?: string; confirmPhrase?: string }): Promise<{ ok: true } | { ok: false; code: "NOT_FOUND" | "ADMIN_ACCOUNT" | "BAD_CONFIRMATION" }> {
  const user = await db.user.findUnique({ where: { id: input.userId } });
  if (!user) return { ok: false, code: "NOT_FOUND" };
  if (user.adminRole) return { ok: false, code: "ADMIN_ACCOUNT" }; // CMS accounts are removed by a Super Admin so the audit trail stays attributable
  if (user.passwordHash) {
    if (!input.password || !(await bcrypt.compare(input.password, user.passwordHash))) return { ok: false, code: "BAD_CONFIRMATION" };
  } else if (input.confirmPhrase !== "DELETE") return { ok: false, code: "BAD_CONFIRMATION" };
  await db.user.delete({ where: { id: user.id } }); // cascades bookmarks/notes/progress/sessions; feedback & donations keep rows with userId = null
  return { ok: true };
}

// ───────────── password change ─────────────
export async function changePassword(input: { userId: string; current: string; next: string }): Promise<{ ok: true } | { ok: false; code: "INVALID_CREDENTIALS" | "WEAK" }> {
  const { passwordSchema } = await import("@/lib/auth-schemas");
  const user = await db.user.findUnique({ where: { id: input.userId } });
  if (!user?.passwordHash || !(await bcrypt.compare(input.current, user.passwordHash))) return { ok: false, code: "INVALID_CREDENTIALS" };
  if (!passwordSchema.safeParse(input.next).success) return { ok: false, code: "WEAK" };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(input.next, BCRYPT_COST), sessionsValidAfter: new Date() } }); // old JWT sessions die
  await db.session.deleteMany({ where: { userId: user.id } });
  return { ok: true };
}
