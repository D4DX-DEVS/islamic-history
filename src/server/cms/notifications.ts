import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { cmsFail, writeAudit, type CmsActor, type CmsResult } from "./guard";
import { sendAnnouncement } from "../push/announce";
import { isPushConfigured, type PushSender } from "../push/sender";

// CMS notifications (FR-66/92): create/edit/schedule/send-now announcements. Every function checks `notification.send`.
const CAP = "notification.send" as const;
const withAdminActor = async (actor: CmsActor): Promise<CmsResult<never> | null> => (can(actor.role, CAP) ? null : cmsFail("FORBIDDEN", "You cannot manage notifications."));
const opt = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());

export const notificationInput = z.object({
  titleMl: z.string().trim().min(1, "Required").max(200),
  titleEn: opt(200),
  bodyMl: z.string().trim().min(1, "Required").max(2000),
  bodyEn: opt(2000),
  audience: z.enum(["all", "guests", "signed_in"]),
  articleId: opt(64),
  scheduledAt: z.preprocess((v) => (v == null || v === "" ? null : v instanceof Date ? v : new Date(String(v).length === 16 ? `${v}:00Z` : String(v))), z.date({ error: "Enter a valid date and time" }).nullable()),
});

export type NotifStatus = "draft" | "scheduled" | "sent";
export const statusOf = (n: { sentAt: Date | null; scheduledAt: Date | null }): NotifStatus => (n.sentAt ? "sent" : n.scheduledAt ? "scheduled" : "draft");

export type NotifRow = {
  id: string; titleMl: string; titleEn: string | null; bodyMl: string; bodyEn: string | null; audience: string; articleId: string | null;
  scheduledAt: Date | null; sentAt: Date | null; deliveredCount: number; failedCount: number; createdAt: Date; status: NotifStatus;
};
const toRow = (n: Omit<NotifRow, "status">): NotifRow => ({ ...n, status: statusOf(n) });

type Fail = CmsResult<never>;
const ok = <T extends object>(x: T) => ({ ok: true as const, ...x });

export async function listNotifications(actor: CmsActor, filter: { status?: string } = {}): Promise<CmsResult<{ rows: NotifRow[]; total: number }>> {
  const g = await withAdminActor(actor); if (g) return g;
  const where = filter.status === "sent" ? { sentAt: { not: null } } : filter.status === "scheduled" ? { sentAt: null, scheduledAt: { not: null } } : filter.status === "draft" ? { sentAt: null, scheduledAt: null } : {};
  const rows = await db.notification.findMany({ where: { kind: "announcement", ...where }, orderBy: { createdAt: "desc" }, take: 200 });
  return ok({ rows: rows.map(toRow), total: rows.length });
}

export async function getNotification(actor: CmsActor, id: string): Promise<CmsResult<{ row: NotifRow }>> {
  const g = await withAdminActor(actor); if (g) return g;
  const n = await db.notification.findUnique({ where: { id } });
  return n ? ok({ row: toRow(n) }) : cmsFail("NOT_FOUND", "Notification not found.");
}

export async function listArticleOptions(actor: CmsActor): Promise<CmsResult<{ options: { value: string; label: string }[] }>> {
  const g = await withAdminActor(actor); if (g) return g;
  const arts = await db.article.findMany({ where: { status: "PUBLISHED" }, select: { id: true, slug: true, translations: { select: { lang: true, title: true } } }, orderBy: { slug: "asc" }, take: 500 });
  return ok({ options: arts.map((a) => ({ value: a.id, label: a.translations.find((t) => t.lang === "en")?.title ?? a.translations[0]?.title ?? a.slug })) });
}

function parse(input: unknown, now: Date): { ok: true; d: z.infer<typeof notificationInput> } | Fail & { fieldErrors?: Record<string, string> } {
  const p = notificationInput.safeParse(input);
  if (!p.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of p.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ...cmsFail("INVALID", "Please fix the highlighted fields."), fieldErrors };
  }
  if (p.data.scheduledAt && p.data.scheduledAt.getTime() <= now.getTime()) return { ...cmsFail("INVALID", "Schedule a time in the future."), fieldErrors: { scheduledAt: "Pick a time in the future (UTC)" } } as never;
  return { ok: true, d: p.data };
}

async function articleOk(id: string | null | undefined) {
  return !id || !!(await db.article.findFirst({ where: { id, status: "PUBLISHED" }, select: { id: true } }));
}

export async function createNotification(actor: CmsActor, input: unknown, now = new Date()): Promise<CmsResult<{ id: string }>> {
  const g = await withAdminActor(actor); if (g) return g;
  const p = parse(input, now); if (!p.ok) return p;
  if (!(await articleOk(p.d.articleId))) return cmsFail("INVALID", "The linked article must be published.");
  const n = await db.notification.create({ data: { ...p.d, articleId: p.d.articleId ?? null, kind: "announcement", createdById: actor.id } });
  await writeAudit(actor, p.d.scheduledAt ? "notification.schedule" : "notification.create", "Notification", n.id, p.d.scheduledAt ? { at: p.d.scheduledAt.toISOString() } : undefined);
  return ok({ id: n.id });
}

export async function updateNotification(actor: CmsActor, id: string, input: unknown, now = new Date()): Promise<CmsResult<{ id: string }>> {
  const g = await withAdminActor(actor); if (g) return g;
  const cur = await db.notification.findUnique({ where: { id }, select: { sentAt: true } });
  if (!cur) return cmsFail("NOT_FOUND", "Notification not found.");
  if (cur.sentAt) return cmsFail("ALREADY_SENT", "A sent notification cannot be edited.");
  const p = parse(input, now); if (!p.ok) return p;
  if (!(await articleOk(p.d.articleId))) return cmsFail("INVALID", "The linked article must be published.");
  const r = await db.notification.updateMany({ where: { id, sentAt: null }, data: { ...p.d, articleId: p.d.articleId ?? null } });
  if (r.count === 0) return cmsFail("ALREADY_SENT", "A sent notification cannot be edited.");
  await writeAudit(actor, p.d.scheduledAt ? "notification.schedule" : "notification.update", "Notification", id);
  return ok({ id });
}

export async function deleteNotification(actor: CmsActor, id: string): Promise<CmsResult<{ id: string }>> {
  const g = await withAdminActor(actor); if (g) return g;
  const r = await db.notification.deleteMany({ where: { id, sentAt: null } });
  if (r.count === 0) return cmsFail("NOT_FOUND", "Only unsent notifications can be deleted (a sent one stays as a record).");
  await writeAudit(actor, "notification.delete", "Notification", id);
  return ok({ id });
}

/** Send now. Needs VAPID (or an injected sender for tests); never marks sent when it cannot deliver. */
export async function sendNow(actor: CmsActor, id: string, deps: { sender?: PushSender; configured?: boolean; now?: Date; onlyIds?: string[] } = {}): Promise<CmsResult<{ delivered: number; failed: number; recipients: number }>> {
  const g = await withAdminActor(actor); if (g) return g;
  const configured = deps.configured ?? isPushConfigured();
  if (!configured && !deps.sender) return cmsFail("NOT_CONFIGURED", "Push is not configured (VAPID keys are missing), so nothing can be sent.");
  const sender = deps.sender ?? (await import("../push/sender")).createWebPushSender();
  const r = await sendAnnouncement(id, sender, deps.now ?? new Date(), deps.onlyIds);
  if (!r.ok) return cmsFail(r.code, r.code === "ALREADY_SENT" ? "This notification was already sent and cannot be sent again." : "Notification not found.");
  await writeAudit(actor, "notification.send", "Notification", id, { delivered: r.delivered, failed: r.failed, recipients: r.recipients });
  return ok({ delivered: r.delivered, failed: r.failed, recipients: r.recipients });
}
