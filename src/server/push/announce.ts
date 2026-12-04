import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { deliverOne, pool, CONCURRENCY } from "./deliver";
import { serializePayload } from "./payload";
import type { PushSender } from "./sender";

export type Audience = "all" | "guests" | "signed_in";

/** Subscriptions matching an announcement audience. Guests have no userId. */
export function audienceWhere(a: string): Prisma.PushSubscriptionWhereInput {
  if (a === "guests") return { userId: null };
  if (a === "signed_in") return { userId: { not: null } };
  return {};
}

export type SendOutcome =
  | { ok: true; delivered: number; failed: number; recipients: number }
  | { ok: false; code: "NOT_FOUND" | "ALREADY_SENT" };

/**
 * Deliver an announcement. Atomically claims it (sentAt set only if still null) so concurrent cron/admin
 * calls cannot double-send; then records delivered/failed counts. Callers must check VAPID config first.
 */
export async function sendAnnouncement(id: string, sender: PushSender, now = new Date(), onlyIds?: string[]): Promise<SendOutcome> {
  const n = await db.notification.findUnique({ where: { id } });
  if (!n) return { ok: false, code: "NOT_FOUND" };
  const claim = await db.notification.updateMany({ where: { id, sentAt: null }, data: { sentAt: now } });
  if (claim.count === 0) return { ok: false, code: "ALREADY_SENT" };
  let url = "/";
  if (n.articleId) {
    const a = await db.article.findUnique({ where: { id: n.articleId }, select: { slug: true, status: true } });
    if (a && a.status === "PUBLISHED") url = `/articles/${a.slug}`;
  }
  const subs = await db.pushSubscription.findMany({ where: { ...audienceWhere(n.audience), ...(onlyIds ? { id: { in: onlyIds } } : {}) } });
  const payloads = {
    ml: serializePayload({ title: n.titleMl, body: n.bodyMl, url, tag: `ann-${n.id}` }),
    en: serializePayload({ title: n.titleEn || n.titleMl, body: n.bodyEn || n.bodyMl, url, tag: `ann-${n.id}` }),
  };
  const res = await pool(subs, CONCURRENCY, (s) => deliverOne({ id: s.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, failureCount: s.failureCount }, s.locale === "en" ? payloads.en : payloads.ml, sender, now));
  const delivered = res.filter((r) => r === "sent").length;
  const failed = res.length - delivered;
  await db.notification.update({ where: { id }, data: { deliveredCount: delivered, failedCount: failed } });
  return { ok: true, delivered, failed, recipients: subs.length };
}

/** Cron: send announcements whose scheduledAt has passed. Returns how many were processed. */
export async function promoteDueNotifications(now: Date, sender: PushSender): Promise<{ sent: number; delivered: number; failed: number }> {
  const due = await db.notification.findMany({ where: { sentAt: null, scheduledAt: { lte: now } }, select: { id: true }, orderBy: { scheduledAt: "asc" }, take: 20 });
  let sent = 0, delivered = 0, failed = 0;
  for (const { id } of due) {
    const r = await sendAnnouncement(id, sender, now);
    if (!r.ok) continue;
    sent++; delivered += r.delivered; failed += r.failed;
    await db.auditLog.create({ data: { actorId: null, action: "notification.send", entity: "Notification", entityId: id, detail: { scheduled: true, delivered: r.delivered, failed: r.failed } } });
  }
  return { sent, delivered, failed };
}
