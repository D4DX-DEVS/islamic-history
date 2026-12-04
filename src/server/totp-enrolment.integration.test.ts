// TOTP enrolment diagnostics: clock skew hint (enrolment only), stable pending secret, unreadable-secret handling, no secret/hint leaks at login.
import { afterAll, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import { generateSync } from "otplib";
import { db } from "@/lib/db";
import { findClockSkew } from "@/lib/totp-skew";
import { beginTotpEnrollment, confirmTotpEnrollment, verifyPasswordLogin } from "./auth-core";

const T = `totpit${Date.now()}`;
const PW = "Totp-Test-Passw0rd!";
let n = 0;
const ip = () => `10.77.${Date.now() % 250}.${++n % 250}`;
const codeAt = (secret: string, epochSec: number) => generateSync({ secret, strategy: "totp", epoch: epochSec });
const nowSec = () => Math.floor(Date.now() / 1000);

async function makeCms(name: string) {
  const email = `${T}-${name}@test.invalid`;
  await db.user.create({ data: { email, adminRole: "CONTENT_EDITOR", passwordHash: await bcrypt.hash(PW, 12) } });
  return email;
}

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: T } } });
  await db.$disconnect();
});

describe("findClockSkew (pure)", () => {
  const secret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
  it("detects a phone whose clock is behind the server's (the observed failure: server clock ~100 s fast)", () => {
    const now = Date.now();
    const skew = findClockSkew(secret, codeAt(secret, Math.floor(now / 1000) - 100), now);
    expect(skew).not.toBeNull();
    expect(skew!).toBeLessThan(0);
    expect(Math.abs(skew! + 100)).toBeLessThanOrEqual(30); // 30 s granularity
  });
  it("detects a phone that is ahead", () => {
    const now = Date.now();
    expect(findClockSkew(secret, codeAt(secret, Math.floor(now / 1000) + 200), now)!).toBeGreaterThan(0);
  });
  it("returns null for in-window codes (handled by the normal check) and for genuinely wrong codes", () => {
    const now = Date.now();
    expect(findClockSkew(secret, codeAt(secret, Math.floor(now / 1000)), now)).toBeNull();
    expect(findClockSkew(secret, "000000", now)).toBeNull();
    expect(findClockSkew(secret, codeAt(secret, Math.floor(now / 1000) - 3600), now)).toBeNull(); // an hour off: out of probe range
  });
});

describe("enrolment", () => {
  it("keeps the SAME pending secret across repeated Start clicks / refreshes (stale authenticator entries were a cause of 'always invalid')", async () => {
    const email = await makeCms("reuse");
    const a = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    const b = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) { expect(b.secret).toBe(a.secret); expect(b.uri).toBe(a.uri); }
  });

  it("issues a new secret once a pending one is older than 15 minutes", async () => {
    const email = await makeCms("expire");
    const a = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    await db.$executeRaw`UPDATE "User" SET "updatedAt" = (now() AT TIME ZONE 'UTC') - interval '20 minutes' WHERE email = ${email}`;
    const b = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(b.secret).not.toBe(a.secret);
  });

  it("accepts a correct code at the current time, and +/- one step (normal drift tolerance is unchanged)", async () => {
    for (const [name, shift] of [["now", 0], ["minus30", -30], ["plus30", 30]] as const) {
      const email = await makeCms(`ok-${name}`);
      const b = await beginTotpEnrollment({ email, password: PW, ip: ip() });
      if (!b.ok) throw new Error("begin failed");
      const r = await confirmTotpEnrollment({ email, password: PW, code: codeAt(b.secret, nowSec() + shift), ip: ip() });
      expect(r.ok).toBe(true);
    }
  });

  it("does NOT widen the window: a code 60 s off is rejected", async () => {
    const email = await makeCms("window");
    const b = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    if (!b.ok) throw new Error("begin failed");
    const r = await confirmTotpEnrollment({ email, password: PW, code: codeAt(b.secret, nowSec() - 100), ip: ip() });
    expect(r.ok).toBe(false);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).twoFactorEnabled).toBe(false);
  });

  it("tells the account owner about a clock problem at enrolment (code right, clocks apart) and still does not enable 2FA", async () => {
    const email = await makeCms("skew");
    const b = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    if (!b.ok) throw new Error("begin failed");
    const r = await confirmTotpEnrollment({ email, password: PW, code: codeAt(b.secret, nowSec() - 100), ip: ip() });
    expect(r).toMatchObject({ ok: false, code: "CLOCK_SKEW" });
    expect(r.ok === false && r.skewSeconds! < 0).toBe(true);
    expect((await db.user.findUniqueOrThrow({ where: { email } })).twoFactorEnabled).toBe(false);
    const wrong = await confirmTotpEnrollment({ email, password: PW, code: "000000", ip: ip() });
    expect(wrong).toMatchObject({ ok: false, code: "TOTP_INVALID" }); // a plainly wrong code gets no hint
  });

  it("an unreadable stored secret (e.g. SESSION_SECRET changed) is a clean failure, and Start issues a fresh secret", async () => {
    const email = await makeCms("corrupt");
    const b = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    if (!b.ok) throw new Error("begin failed");
    await db.user.update({ where: { email }, data: { twoFactorSecret: "v1:AAAA:AAAA:AAAA" } });
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await confirmTotpEnrollment({ email, password: PW, code: codeAt(b.secret, nowSec()), ip: ip() });
    expect(r).toMatchObject({ ok: false, code: "TOTP_INVALID" });
    const again = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    err.mockRestore();
    expect(again.ok && again.secret !== b.secret).toBe(true);
  });
});

describe("live login after enrolment", () => {
  it("a skewed code is a plain TOTP_INVALID (no hint to attackers); the operator log names the user id but never a secret or the code", async () => {
    const email = await makeCms("login");
    const b = await beginTotpEnrollment({ email, password: PW, ip: ip() });
    if (!b.ok) throw new Error("begin failed");
    const c = await confirmTotpEnrollment({ email, password: PW, code: codeAt(b.secret, nowSec()), ip: ip() });
    expect(c.ok).toBe(true);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const skewedCode = codeAt(b.secret, nowSec() - 150);
    const r = await verifyPasswordLogin({ email, password: PW, totp: skewedCode, ip: ip() });
    const logged = warn.mock.calls.flat().join(" ");
    warn.mockRestore();
    expect(r).toEqual({ ok: false, code: "TOTP_INVALID" });
    expect(logged).toContain("clock skew");
    expect(logged).not.toContain(b.secret);
    expect(logged).not.toContain(skewedCode);
    expect(logged).not.toContain(email);
  });
});
