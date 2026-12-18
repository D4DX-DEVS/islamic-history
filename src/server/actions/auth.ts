"use server";
import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { clientIp as clientIpOf } from "../client-ip";
import { signIn, signOut } from "@/auth";
import { beginTotpEnrollment, confirmTotpEnrollment, registerUser, requestOtp } from "../auth-core";
import { emailSchema, passwordSchema, totpSchema } from "@/lib/auth-schemas";

type Fail<C extends string = string> = { ok: false; code: C };
const clientIp = async () => {
  const h = await headers();
  return clientIpOf(h);
};

/** Maps Auth.js errors raised by our Credentials providers to stable codes the UI can translate. */
async function credentialsSignIn(provider: "password" | "otp", data: Record<string, string>): Promise<{ ok: true } | Fail> {
  try {
    await signIn(provider, { ...data, redirect: false });
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, code: (e as AuthError & { code?: string }).code ?? "INVALID_CREDENTIALS" };
    throw e; // framework redirects etc.
  }
}

export async function signInWithPassword(input: { email: string; password: string; totp?: string }) {
  return credentialsSignIn("password", { email: input.email, password: input.password, totp: input.totp ?? "" });
}

export async function signUp(input: { name?: string; email: string; password: string }): Promise<{ ok: true } | Fail> {
  const r = await registerUser(input, await clientIp());
  if (!r.ok) return { ok: false, code: r.code === "INVALID" ? (r.message ?? "INVALID") : r.code };
  return credentialsSignIn("password", { email: input.email, password: input.password, totp: "" });
}

export async function sendOtp(phone: string) {
  return requestOtp(phone, await clientIp());
}
export async function signInWithOtp(input: { phone: string; code: string }) {
  return credentialsSignIn("otp", { phone: input.phone, code: input.code });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

/** Same sign-out without the redirect, so the page can report success or failure and then navigate itself. */
export async function signOutQuietly(): Promise<{ ok: boolean }> {
  try {
    await signOut({ redirect: false });
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// ── CMS 2FA enrolment (pre-login; requires the correct password) ──
export async function adminBeginEnrollment(input: { email: string; password: string }) {
  const r = await beginTotpEnrollment({ ...input, ip: await clientIp() });
  return r; // includes the secret + otpauth URI by design: shown once to the person enrolling
}
export async function adminConfirmEnrollment(input: { email: string; password: string; code: string }) {
  if (!totpSchema.safeParse(input.code).success) return { ok: false as const, code: "TOTP_INVALID" as const };
  return confirmTotpEnrollment({ ...input, ip: await clientIp() });
}

export async function validateCredentialsShape(input: { email: string; password: string }) {
  return { email: emailSchema.safeParse(input.email).success, password: passwordSchema.safeParse(input.password).success };
}
