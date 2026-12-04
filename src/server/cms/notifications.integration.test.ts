import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { audienceWhere, promoteDueNotifications } from "../push/announce";
import type { PushSender } from "../push/sender";
import type { CmsActor } from "./guard";
import { createNotification, deleteNotification, getNotification, listNotifications, sendNow, updateNotification } from "./notifications";

vi.mock("@/server/session", () => ({ getAdminActor: vi.fn(), getCurrentUser: vi.fn() }));

const RUN = `IT-NOTIF-${Date.now()}`;
const ep = (n: string) => `https://fcm.googleapis.com/fcm/send/${RUN}/${n}`;
const KEYS = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
let superAdmin: CmsActor, publisher: CmsActor, editor: CmsActor, translator: CmsActor, reviewer: CmsActor;
let userId = "";
const subIds: Record<string, string> = {};
const input = (extra: object = {}) => ({ titleMl: `${RUN} ശീർഷകം`, titleEn: `${RUN} title`, bodyMl: "സന്ദേശം", bodyEn: "message", audience: "all", ...extra });
const created: string[] = [];
const mk = async (extra: object = {}, who = publisher) => { const r = await createNotification(who, input(extra)); if (r.ok) created.push(r.id); return r; };
const fake = (fail: Record<string, number> = {}) => {
  const calls: { endpoint: string; payload: string }[] = [];
  const sender: PushSender = async (t, payload) => { calls.push({ endpoint: t.endpoint, payload }); const s = Object.entries(fail).find(([k]) => t.endpoint.endsWith(k))?.[1]; return s ? { ok: false, status: s } : { ok: true }; };
  return { sender, calls };
};

beforeAll(async () => {
  const get = async (e: string): Promise<CmsActor> => { const u = await db.user.findUniqueOrThrow({ where: { email: e } }); return { id: u.id, role: u.adminRole! }; };
  [publisher, editor, translator, reviewer] = await Promise.all(["publisher", "editor", "translator", "reviewer"].map((n) => get(`${n}@local.test`)));
  superAdmin = await get(process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@local.test");
  userId = (await db.user.create({ data: { email: `${RUN}@x.test` } })).id;
  for (const [n, u] of [["guest", null], ["guest-en", null], ["member", userId], ["gone", null]] as const) {
    subIds[n] = (await db.pushSubscription.create({ data: { endpoint: ep(n), ...KEYS, userId: u, locale: n === "guest-en" ? "en" : "ml" } })).id;
  }
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entity: "Notification", entityId: { in: created } } });
  await db.notification.deleteMany({ where: { titleMl: { startsWith: RUN } } });
  await db.pushSubscription.deleteMany({ where: { endpoint: { startsWith: `https://fcm.googleapis.com/fcm/send/${RUN}` } } });
  await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});

describe("permission matrix", () => {
  it("only Publisher and Super Admin may use notifications", async () => {
    const n = await mk();
    expect(n.ok).toBe(true);
    const id = n.ok ? n.id : "";
    for (const who of [editor, translator, reviewer]) {
      expect((await listNotifications(who)).ok).toBe(false);
      expect((await getNotification(who, id)).ok).toBe(false);
      expect((await createNotification(who, input())).ok).toBe(false);
      expect((await updateNotification(who, id, input())).ok).toBe(false);
      expect((await sendNow(who, id, { sender: fake().sender })).ok).toBe(false);
      expect((await deleteNotification(who, id)).ok).toBe(false);
    }
    expect((await listNotifications(superAdmin)).ok).toBe(true);
    expect((await mk({}, superAdmin)).ok).toBe(true);
  });
});

describe("create / edit / validate", () => {
  it("validates input and schedule time", async () => {
    expect((await createNotification(publisher, input({ titleMl: "" }))).ok).toBe(false);
    expect((await createNotification(publisher, input({ audience: "everyone" }))).ok).toBe(false);
    expect((await createNotification(publisher, input({ scheduledAt: "2000-01-01T00:00" }))).ok).toBe(false);
    expect((await createNotification(publisher, input({ articleId: "nonexistent" }))).ok).toBe(false);
  });
  it("updates drafts and audits create", async () => {
    const r = await mk();
    const id = r.ok ? r.id : "";
    expect((await updateNotification(publisher, id, input({ bodyMl: "പുതിയത്" }))).ok).toBe(true);
    expect((await getNotification(publisher, id)))
      .toMatchObject({ ok: true, row: { bodyMl: "പുതിയത്", status: "draft" } });
    expect(await db.auditLog.count({ where: { entity: "Notification", entityId: id, action: "notification.create" } })).toBe(1);
  });
});

describe("audience filtering", () => {
  it("maps audiences to subscription filters", async () => {
    const where = { endpoint: { startsWith: `https://fcm.googleapis.com/fcm/send/${RUN}` } };
    const count = (a: string) => db.pushSubscription.count({ where: { ...where, ...audienceWhere(a) } });
    expect(await count("all")).toBe(4);
    expect(await count("guests")).toBe(3);
    expect(await count("signed_in")).toBe(1);
  });
});

describe("send now", () => {
  it("refuses when push is not configured and does not mark it sent", async () => {
    const r = await mk();
    const id = r.ok ? r.id : "";
    expect(await sendNow(publisher, id, { configured: false })).toMatchObject({ ok: false, code: "NOT_CONFIGURED" });
    expect((await db.notification.findUnique({ where: { id } }))!.sentAt).toBeNull();
  });

  it("delivers to the audience in each locale, records counts, prunes 410, audits, and cannot be re-sent", async () => {
    const r = await mk({ audience: "guests" });
    const id = r.ok ? r.id : "";
    const f = fake({ gone: 410 });
    const onlyIds = [subIds.guest, subIds["guest-en"], subIds.member, subIds.gone];
    const s = await sendNow(superAdmin, id, { sender: f.sender, configured: true, onlyIds });
    expect(s).toMatchObject({ ok: true, delivered: 2, failed: 1, recipients: 3 });
    const sentTo = f.calls.map((c) => c.endpoint);
    expect(sentTo).not.toContain(ep("member")); // signed-in excluded for guests audience
    const en = JSON.parse(f.calls.find((c) => c.endpoint === ep("guest-en"))!.payload);
    const ml = JSON.parse(f.calls.find((c) => c.endpoint === ep("guest"))!.payload);
    expect(en.title).toContain("title");
    expect(ml.title).toContain("ശീർഷകം");
    const row = await db.notification.findUnique({ where: { id } });
    expect(row).toMatchObject({ deliveredCount: 2, failedCount: 1 });
    expect(row!.sentAt).not.toBeNull();
    expect(await db.pushSubscription.findUnique({ where: { id: subIds.gone } })).toBeNull();
    expect(await db.auditLog.count({ where: { entity: "Notification", entityId: id, action: "notification.send" } })).toBe(1);
    expect(await sendNow(publisher, id, { sender: f.sender, configured: true })).toMatchObject({ ok: false, code: "ALREADY_SENT" });
    expect((await updateNotification(publisher, id, input())).ok).toBe(false);
    expect((await deleteNotification(publisher, id)).ok).toBe(false);
  });
});

describe("scheduling", () => {
  it("promoteDueNotifications sends only due, unsent scheduled items", async () => {
    const future = new Date(Date.now() + 3_600_000).toISOString().slice(0, 16);
    const later = await mk({ scheduledAt: future });
    const dueRes = await mk();
    const dueId = dueRes.ok ? dueRes.id : "";
    await db.notification.update({ where: { id: dueId }, data: { scheduledAt: new Date(Date.now() - 60_000), audience: "signed_in" } });
    const f = fake();
    const r = await promoteDueNotifications(new Date(), f.sender);
    expect(r.sent).toBeGreaterThanOrEqual(1);
    expect((await db.notification.findUnique({ where: { id: dueId } }))!.sentAt).not.toBeNull();
    expect((await db.notification.findUnique({ where: { id: later.ok ? later.id : "" } }))!.sentAt).toBeNull();
    expect(await db.auditLog.count({ where: { entity: "Notification", entityId: dueId, action: "notification.send" } })).toBe(1);
  });
});
