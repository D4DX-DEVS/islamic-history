import type { AcctStrings } from "@/i18n/strings-account";
import { normalizePhone } from "@/lib/auth-schemas";

/** Open-redirect protection: only same-site absolute paths ("/x"), never "//host" or "/\host" or URLs. */
export function safeNext(raw: string | string[] | null | undefined, fallback = "/"): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v || typeof v !== "string") return fallback;
  if (!v.startsWith("/") || v.startsWith("//") || v.startsWith("/\\") || /[\u0000-\u001f]/.test(v)) return fallback;
  return v;
}

/** Translates a server error code or Zod message key; never throws. */
export function errText(a: AcctStrings, code: string | undefined): string {
  if (!code) return a.errors.GENERIC;
  return a.errors[code] ?? a.keys[code] ?? a.errors.GENERIC;
}

/** Translates a Zod message key used by the shared schemas (field-level). */
export function keyText(a: AcctStrings, key: string | undefined): string | undefined {
  if (!key) return undefined;
  return a.keys[key] ?? key;
}

export const passwordRules = (pw: string) => ({ len: pw.length >= 10, letter: /[A-Za-z]/.test(pw), digit: /\d/.test(pw) });

export { normalizePhone };
