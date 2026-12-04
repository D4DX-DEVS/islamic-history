import { z } from "zod";

// Shared (client + server) validation. Server always re-validates.
export const passwordSchema = z
  .string()
  .min(10, "password_short")
  .max(128, "password_long")
  .regex(/[A-Za-z]/, "password_letter")
  .regex(/\d/, "password_digit");

export const emailSchema = z.string().trim().toLowerCase().email("email_invalid").max(200);

/** Accepts +91XXXXXXXXXX, 91XXXXXXXXXX, or a 10-digit Indian mobile; returns E.164. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/[\s\-()]/g, "");
  if (/^[6-9]\d{9}$/.test(d)) return `+91${d}`;
  if (/^91[6-9]\d{9}$/.test(d)) return `+${d}`;
  if (/^\+[1-9]\d{9,14}$/.test(d)) return d;
  return null;
}

export const registerSchema = z.object({ name: z.string().trim().min(2, "name_short").max(60).optional(), email: emailSchema, password: passwordSchema });
export const totpSchema = z.string().trim().regex(/^\d{6}$/, "totp_format");
