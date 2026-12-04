import { z } from "zod";
import { db } from "@/lib/db";
import { hasTimePassed, istDateKey, parseHm } from "./time";

const b64url = z.string().min(8).max(512).regex(/^[A-Za-z0-9_-]+={0,2}$/, "Invalid key encoding");
// p256dh is a 65-byte uncompressed P-256 point (87 base64url chars); auth is 16 bytes (22 chars).
const p256dh = b64url.refine((v) => v.replace(/=+$/, "").length === 87, "Invalid p256dh key length");
const authKey = b64url.refine((v) => v.replace(/=+$/, "").length === 22, "Invalid auth key length");

// SSRF guard: the server POSTs to this URL, so only real push-service hosts are accepted.
const PUSH_HOSTS = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com"]);
const PUSH_SUFFIXES = [".push.services.mozilla.com", ".notify.windows.com", ".push.apple.com"];
export function isAllowedPushEndpoint(raw: string): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return false;
  const host = u.hostname.toLowerCase();
  return PUSH_HOSTS.has(host) || PUSH_SUFFIXES.some((s) => host.endsWith(s) && host.length > s.length);
}
export const endpointSchema = z.string().trim().max(1000).url().refine((u) => u.startsWith("https://"), "Endpoint must be https").refine(isAllowedPushEndpoint, "Endpoint is not an allowed push service");
const hm = z.string().refine((v) => parseHm(v) !== null, "Use HH:mm");

export const subscribeSchema = z.object({
  endpoint: endpointSchema,
  keys: z.object({ p256dh, auth: authKey }),
  locale: z.enum(["ml", "en"]).default("ml"),
  dailyStory: z.boolean().default(true),
  onThisDay: z.boolean().default(true),
  reminders: z.boolean().default(true),
  notifyTime: hm.default("07:00"),
});
export const patchSchema = z.object({
  endpoint: endpointSchema,
  locale: z.enum(["ml", "en"]).optional(),
  dailyStory: z.boolean().optional(), onThisDay: z.boolean().optional(), reminders: z.boolean().optional(),
  notifyTime: hm.optional(),
});
export const unsubscribeSchema = z.object({ endpoint: endpointSchema });

export type SubResult<T = object> = ({ ok: true } & T) | { ok: false; code: "INVALID" | "FORBIDDEN" | "NOT_FOUND" };

/** Upsert by endpoint. A row owned by another user cannot be taken over by a different caller. */
export async function upsertSubscription(input: unknown, userId: string | null, now = new Date()): Promise<SubResult<{ id: string }>> {
  const p = subscribeSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  const d = p.data;
  const existing = await db.pushSubscription.findUnique({ where: { endpoint: d.endpoint }, select: { id: true, userId: true } });
  if (existing?.userId && existing.userId !== userId) return { ok: false, code: "FORBIDDEN" };
  const prefs = { locale: d.locale, dailyStory: d.dailyStory, onThisDay: d.onThisDay, reminders: d.reminders, notifyTime: d.notifyTime };
  // A new subscription whose daily time already passed today starts tomorrow (no surprise immediate push).
  const lastDailyOn = hasTimePassed(d.notifyTime, now) ? istDateKey(now) : null;
  const row = await db.pushSubscription.upsert({
    where: { endpoint: d.endpoint },
    create: { endpoint: d.endpoint, p256dh: d.keys.p256dh, auth: d.keys.auth, userId, lastDailyOn, ...prefs },
    update: { p256dh: d.keys.p256dh, auth: d.keys.auth, failureCount: 0, ...(userId ? { userId } : {}), ...prefs },
    select: { id: true },
  });
  return { ok: true, id: row.id };
}

async function owned(endpoint: string, userId: string | null) {
  const row = await db.pushSubscription.findUnique({ where: { endpoint }, select: { id: true, userId: true } });
  if (!row) return { err: "NOT_FOUND" as const };
  if (row.userId && row.userId !== userId) return { err: "FORBIDDEN" as const };
  return { row };
}

export async function updatePrefs(input: unknown, userId: string | null, now = new Date()): Promise<SubResult> {
  const p = patchSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  const { endpoint, ...rest } = p.data;
  const o = await owned(endpoint, userId);
  if (o.err) return { ok: false, code: o.err };
  const data: Record<string, unknown> = { ...rest };
  if (rest.notifyTime && hasTimePassed(rest.notifyTime, now)) data.lastDailyOn = istDateKey(now); // moving the time earlier never re-sends today
  await db.pushSubscription.update({ where: { endpoint }, data });
  return { ok: true };
}

export async function removeSubscription(input: unknown, userId: string | null): Promise<SubResult> {
  const p = unsubscribeSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  const o = await owned(p.data.endpoint, userId);
  if (o.err) return o.err === "NOT_FOUND" ? { ok: true } : { ok: false, code: o.err }; // idempotent
  await db.pushSubscription.delete({ where: { endpoint: p.data.endpoint } });
  return { ok: true };
}
