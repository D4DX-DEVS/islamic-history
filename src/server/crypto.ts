import "server-only";
import crypto from "node:crypto";

// Symmetric encryption for secrets stored in the DB (TOTP seeds). AES-256-GCM, key derived from SESSION_SECRET.
// Rotating SESSION_SECRET invalidates stored 2FA secrets (users must re-enrol) — documented in docs/AUTH.md.
function key(): Buffer {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (>= 32 chars)");
  return crypto.createHash("sha256").update(`${s}:enc:v1`).digest();
}

export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), enc.toString("base64")].join(":");
}

export function decrypt(payload: string): string {
  const [v, iv, tag, data] = payload.split(":");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("bad ciphertext");
  const d = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(data, "base64")), d.final()]).toString("utf8");
}

/** HMAC for short-lived codes (OTP, recovery codes): never store them in plain text. */
export const hmac = (value: string): string => crypto.createHmac("sha256", key()).update(value).digest("hex");
export const safeEqual = (a: string, b: string): boolean => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
