import { db } from "@/lib/db";
import { getAppSettings } from "@/lib/content/settings";
import { deliverOne, pool, CONCURRENCY, type DeliverOutcome } from "./deliver";
import { buildDailyStory, buildOnThisDay, buildReminder, type Loc } from "./messages";
import { serializePayload, type PushPayload } from "./payload";
import type { PushSender } from "./sender";
import { hasTimePassed, istDateKey } from "./time";

export const REMINDER_AFTER_MS = 3 * 86_400_000; // FR-65: unfinished and untouched for 3 days; at most one reminder per 3 days

export type RunSummary = { considered: number; due: number; served: number; messagesSent: number; removed: number; failed: number };

type Opts = { sender: PushSender; hijriAdjust?: number; ids?: string[] };

/** Most recent unfinished path progress older than 3 days, unless this subscription got a reminder within 3 days. */
async function reminderFor(subId: string, userId: string | null, loc: Loc, now: Date): Promise<PushPayload | null> {
  if (!userId) return null;
  const since = new Date(now.getTime() - REMINDER_AFTER_MS);
  const recent = await db.auditLog.findFirst({ where: { action: "push.reminder", entity: "PushSubscription", entityId: subId, createdAt: { gt: since } }, select: { id: true } });
  if (recent) return null;
  const p = await db.pathProgress.findFirst({
    where: { userId, completedAt: null, updatedAt: { lte: since }, path: { published: true } },
    orderBy: { updatedAt: "desc" }, select: { path: { select: { slug: true, titleMl: true, titleEn: true } } },
  });
  if (!p) return null;
  const title = loc === "ml" ? p.path.titleMl : p.path.titleEn || p.path.titleMl;
  return buildReminder(loc, { slug: p.path.slug, title }, now);
}

/**
 * Cron entry (every ~15 min). For each subscription whose IST notifyTime has passed today and lastDailyOn != today:
 * sends daily story / on-this-day / reminder per its prefs, then marks lastDailyOn=today (only if something was
 * delivered or nothing was due, so a transient failure retries on the next run until the failure limit drops it).
 */
export async function runDueNotifications(now: Date, opts: Opts): Promise<RunSummary> {
  const today = istDateKey(now);
  const subs = await db.pushSubscription.findMany({
    where: { OR: [{ lastDailyOn: null }, { lastDailyOn: { not: today } }], ...(opts.ids ? { id: { in: opts.ids } } : {}) },
  });
  const due = subs.filter((s) => hasTimePassed(s.notifyTime, now) && (s.dailyStory || s.onThisDay || s.reminders));
  const adjust = opts.hijriAdjust ?? (await getAppSettings()).hijriAdjustDays;
  const cache = new Map<string, Promise<PushPayload | null>>();
  const once = (k: string, f: () => Promise<PushPayload | null>) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k)!; };
  const sum: RunSummary = { considered: subs.length, due: due.length, served: 0, messagesSent: 0, removed: 0, failed: 0 };

  await pool(due, CONCURRENCY, async (s) => {
    // Claim today's slot BEFORE sending: of two overlapping cron runs only one flips lastDailyOn and may send.
    const claim = await db.pushSubscription.updateMany({ where: { id: s.id, OR: [{ lastDailyOn: null }, { lastDailyOn: { not: today } }] }, data: { lastDailyOn: today } });
    if (claim.count !== 1) { sum.due--; return; }
    const release = () => db.pushSubscription.updateMany({ where: { id: s.id, lastDailyOn: today }, data: { lastDailyOn: s.lastDailyOn } }); // nothing delivered: let the next run retry
    const loc: Loc = s.locale === "en" ? "en" : "ml";
    const msgs: { p: PushPayload; reminder?: boolean }[] = [];
    if (s.dailyStory) { const p = await once(`d-${loc}`, () => buildDailyStory(loc, now)); if (p) msgs.push({ p }); }
    if (s.onThisDay) { const p = await once(`o-${loc}`, () => buildOnThisDay(loc, now, adjust)); if (p) msgs.push({ p }); }
    if (s.reminders) { const p = await reminderFor(s.id, s.userId, loc, now); if (p) msgs.push({ p, reminder: true }); }
    let sent = 0;
    let gone = false;
    let lastBad: DeliverOutcome | null = null;
    let failureCount = s.failureCount;
    for (const m of msgs) {
      const o = await deliverOne({ id: s.id, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, failureCount }, serializePayload(m.p), opts.sender, now);
      if (o === "sent") {
        sent++; sum.messagesSent++;
        if (m.reminder) await db.auditLog.create({ data: { actorId: null, action: "push.reminder", entity: "PushSubscription", entityId: s.id } });
      } else if (o === "gone" || o === "dropped") { gone = true; sum.removed++; break; }
      else { lastBad = o; failureCount++; sum.failed++; }
    }
    if (gone) { await release(); return; }
    if (sent > 0 || (msgs.length === 0 && !lastBad)) sum.served++;
    else await release();
  });
  return sum;
}
