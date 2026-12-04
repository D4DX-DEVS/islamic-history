import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { hijriToday } from "./messages";
import { runDueNotifications } from "./scheduler";
import { istDateKey } from "./time";
import { removeSubscription, updatePrefs, upsertSubscription } from "./subscription";
import type { PushSender } from "./sender";

vi.mock("@/server/session", () => ({ getAdminActor: vi.fn(), getCurrentUser: vi.fn() }));

const RUN = `IT-PUSH-${Date.now()}`;
const ep = (n: string) => `https://fcm.googleapis.com/fcm/send/${RUN}/${n}`;
const KEYS = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
const NOW = new Date("2026-03-10T05:00:00Z"); // 10:30 IST
const TODAY = istDateKey(NOW);
let eventId = "", userId = "", pathId = "";
const ids: string[] = [];

const mkSub = async (n: string, data: Record<string, unknown> = {}) => {
  const s = await db.pushSubscription.create({ data: { endpoint: ep(n), p256dh: KEYS.p256dh, auth: KEYS.auth, notifyTime: "07:00", dailyStory: false, onThisDay: true, reminders: false, ...data } });
  ids.push(s.id);
  return s;
};
const fake = (status: Record<string, number | "ok"> = {}) => {
  const calls: { endpoint: string; payload: string }[] = [];
  const sender: PushSender = async (t, payload) => {
    calls.push({ endpoint: t.endpoint, payload });
    const s = Object.entries(status).find(([k]) => t.endpoint.endsWith(k))?.[1] ?? "ok";
    return s === "ok" ? { ok: true } : { ok: false, status: s };
  };
  return { sender, calls };
};
const run = (sender: PushSender) => runDueNotifications(NOW, { sender, hijriAdjust: 0, ids });

beforeAll(async () => {
  const h = hijriToday(NOW, 0);
  eventId = (await db.event.create({ data: { slug: `${RUN}-ev`.toLowerCase(), nameMl: "ഇവന്റ്", nameEn: "Test event", hijriMonth: h.month, hijriDay: h.day, yearHijri: 1, published: true } })).id;
  userId = (await db.user.create({ data: { email: `${RUN}@x.test` } })).id;
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entity: "PushSubscription", entityId: { in: ids } } });
  await db.pushSubscription.deleteMany({ where: { endpoint: { startsWith: `https://fcm.googleapis.com/fcm/send/${RUN}` } } });
  if (pathId) await db.learningPath.deleteMany({ where: { id: pathId } });
  await db.event.deleteMany({ where: { id: eventId } });
  await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});

describe("runDueNotifications", () => {
  it("sends once per IST day inside the time window and respects prefs", async () => {
    const due = await mkSub("due");
    const early = await mkSub("early", { notifyTime: "23:00" }); // later today: not due
    const off = await mkSub("off", { onThisDay: false });
    const served = await mkSub("served", { lastDailyOn: TODAY });
    const f = fake();
    const r = await run(f.sender);
    const sentTo = f.calls.map((c) => c.endpoint);
    expect(sentTo).toContain(due.endpoint);
    for (const s of [early, off, served]) expect(sentTo).not.toContain(s.endpoint);
    expect(r.messagesSent).toBeGreaterThanOrEqual(1);
    const payload = JSON.parse(f.calls.find((c) => c.endpoint === due.endpoint)!.payload);
    expect(payload.url).toMatch(/^\/(events\/|on-this-day)/);
    expect((await db.pushSubscription.findUnique({ where: { id: due.id } }))!.lastDailyOn).toBe(TODAY);
    // second run the same day: nothing re-sent
    const f2 = fake();
    await run(f2.sender);
    expect(f2.calls.map((c) => c.endpoint)).not.toContain(due.endpoint);
    // later in the day the "early" one becomes due
    const f3 = fake();
    await runDueNotifications(new Date("2026-03-10T17:45:00Z"), { sender: f3.sender, hijriAdjust: 0, ids }); // 23:15 IST
    expect(f3.calls.map((c) => c.endpoint)).toContain(early.endpoint);
  });

  it("deletes subscriptions the push service reports gone (404/410)", async () => {
    const a = await mkSub("gone410"), b = await mkSub("gone404");
    await run(fake({ gone410: 410, gone404: 404 }).sender);
    expect(await db.pushSubscription.findUnique({ where: { id: a.id } })).toBeNull();
    expect(await db.pushSubscription.findUnique({ where: { id: b.id } })).toBeNull();
  });

  it("counts other failures, retries, and drops after 5", async () => {
    const s = await mkSub("flaky");
    for (let i = 1; i <= 4; i++) {
      await run(fake({ flaky: 500 }).sender);
      const row = await db.pushSubscription.findUnique({ where: { id: s.id } });
      expect(row!.failureCount).toBe(i);
      expect(row!.lastDailyOn).not.toBe(TODAY); // not marked served, will retry
    }
    await run(fake({ flaky: 500 }).sender);
    expect(await db.pushSubscription.findUnique({ where: { id: s.id } })).toBeNull();
  });

  it("sends a path reminder only to signed-in users with stale unfinished progress, at most once per 3 days", async () => {
    const path = await db.learningPath.create({ data: { slug: `${RUN}-path`.toLowerCase(), titleMl: "പാത", titleEn: "Test path", published: true } });
    pathId = path.id;
    const old = new Date(NOW.getTime() - 4 * 86_400_000);
    await db.pathProgress.create({ data: { userId, pathId, completedItemIds: [], updatedAt: old } });
    const guest = await mkSub("rem-guest", { onThisDay: false, reminders: true });
    const user = await mkSub("rem-user", { onThisDay: false, reminders: true, userId, locale: "en" });
    const f = fake();
    await run(f.sender);
    expect(f.calls.map((c) => c.endpoint)).not.toContain(guest.endpoint);
    const call = f.calls.find((c) => c.endpoint === user.endpoint)!;
    expect(JSON.parse(call.payload).url).toBe(`/paths/${path.slug}`);
    // next day: still within 3 days of the reminder -> none
    await db.pushSubscription.update({ where: { id: user.id }, data: { lastDailyOn: null } });
    const f2 = fake();
    await runDueNotifications(new Date(NOW.getTime() + 86_400_000), { sender: f2.sender, hijriAdjust: 0, ids });
    expect(f2.calls.map((c) => c.endpoint)).not.toContain(user.endpoint);
  });
});

describe("subscription persistence", () => {
  it("upserts by endpoint, patches prefs, enforces ownership and deletes", async () => {
    const body = { endpoint: ep("api"), keys: KEYS, locale: "en", notifyTime: "08:15" };
    const a = await upsertSubscription(body, null, NOW); // 13:45 IST: time passed -> starts tomorrow
    expect(a.ok).toBe(true);
    const row = await db.pushSubscription.findUnique({ where: { endpoint: body.endpoint } });
    expect(row).toMatchObject({ locale: "en", notifyTime: "08:15", userId: null, lastDailyOn: TODAY });
    const again = await upsertSubscription({ ...body, notifyTime: "09:00" }, userId, NOW);
    expect(again.ok).toBe(true);
    expect(await db.pushSubscription.count({ where: { endpoint: body.endpoint } })).toBe(1);
    expect((await db.pushSubscription.findUnique({ where: { endpoint: body.endpoint } }))!.userId).toBe(userId);
    expect(await upsertSubscription(body, null, NOW)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await updatePrefs({ endpoint: body.endpoint, dailyStory: false }, null)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect((await updatePrefs({ endpoint: body.endpoint, dailyStory: false }, userId)).ok).toBe(true);
    expect((await db.pushSubscription.findUnique({ where: { endpoint: body.endpoint } }))!.dailyStory).toBe(false);
    expect(await upsertSubscription({ ...body, endpoint: "http://x.test/a" }, null)).toMatchObject({ ok: false, code: "INVALID" });
    expect((await removeSubscription({ endpoint: body.endpoint }, userId)).ok).toBe(true);
    expect(await db.pushSubscription.findUnique({ where: { endpoint: body.endpoint } })).toBeNull();
  });
});

describe("overlapping runs", () => {
  it("two simultaneous runDueNotifications deliver a due subscription exactly once", async () => {
    const s = await mkSub("overlap", { lastDailyOn: null });
    const f = fake();
    const go = () => runDueNotifications(NOW, { sender: f.sender, hijriAdjust: 0, ids: [s.id] });
    await Promise.all([go(), go(), go()]);
    expect(f.calls.filter((c) => c.endpoint === s.endpoint)).toHaveLength(1);
    expect((await db.pushSubscription.findUniqueOrThrow({ where: { id: s.id } })).lastDailyOn).toBe(TODAY);
  });
  it("a failed delivery releases the claim so the next run retries", async () => {
    const s = await mkSub("retry", { lastDailyOn: null });
    const bad = fake({ retry: 500 });
    await runDueNotifications(NOW, { sender: bad.sender, hijriAdjust: 0, ids: [s.id] });
    expect((await db.pushSubscription.findUniqueOrThrow({ where: { id: s.id } })).lastDailyOn).toBeNull();
    const good = fake();
    await runDueNotifications(NOW, { sender: good.sender, hijriAdjust: 0, ids: [s.id] });
    expect(good.calls).toHaveLength(1);
  });
});
