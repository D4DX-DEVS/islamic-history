import { db } from "@/lib/db";
import type { PushSender, PushTarget } from "./sender";

export const MAX_FAILURES = 5;
export const CONCURRENCY = 10;

export type DeliverySub = PushTarget & { id: string; failureCount: number };
export type DeliverOutcome = "sent" | "gone" | "failed" | "dropped";

/** Run `fn` over items with a concurrency limit. */
export async function pool<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const worker = async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * Send one payload and apply bookkeeping: 404/410 -> delete subscription; other error -> failureCount+1 and
 * delete after MAX_FAILURES; success -> failureCount reset, lastSentAt set.
 */
export async function deliverOne(sub: DeliverySub, payload: string, sender: PushSender, now = new Date()): Promise<DeliverOutcome> {
  let r;
  try { r = await sender(sub, payload); } catch { r = { ok: false as const, status: null }; }
  if (r.ok) {
    await db.pushSubscription.updateMany({ where: { id: sub.id }, data: { failureCount: 0, lastSentAt: now } });
    return "sent";
  }
  if (r.status === 404 || r.status === 410) {
    await db.pushSubscription.deleteMany({ where: { id: sub.id } });
    return "gone";
  }
  const next = sub.failureCount + 1;
  if (next >= MAX_FAILURES) {
    await db.pushSubscription.deleteMany({ where: { id: sub.id } });
    return "dropped";
  }
  await db.pushSubscription.updateMany({ where: { id: sub.id }, data: { failureCount: next } });
  return "failed";
}

export type Counts = { delivered: number; failed: number };

/** Broadcast the same payload to many subscriptions in concurrency-limited batches. */
export async function deliverMany(subs: DeliverySub[], payload: string, sender: PushSender, now = new Date()): Promise<Counts> {
  const res = await pool(subs, CONCURRENCY, (s) => deliverOne(s, payload, sender, now));
  const delivered = res.filter((r) => r === "sent").length;
  return { delivered, failed: res.length - delivered };
}
