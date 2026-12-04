import { beforeEach, describe, expect, it, vi } from "vitest";

const publishDueArticles = vi.fn(async () => 2);
const runDueNotifications = vi.fn(async () => ({ considered: 0, due: 0, served: 0, messagesSent: 0, removed: 0, failed: 0 }));
const promoteDueNotifications = vi.fn(async () => ({ sent: 1, delivered: 3, failed: 0 }));
vi.mock("@/server/article-workflow", () => ({ publishDueArticles }));
vi.mock("@/server/push/scheduler", () => ({ runDueNotifications }));
vi.mock("@/server/push/announce", () => ({ promoteDueNotifications }));

const SECRET = "test-cron-secret-123456";
const req = (auth?: string) => new Request("http://localhost/api/cron/x", { headers: auth ? { authorization: auth } : {} });

beforeEach(() => {
  process.env.CRON_SECRET = SECRET;
  process.env.VAPID_PUBLIC_KEY = "pub"; process.env.VAPID_PRIVATE_KEY = "priv"; process.env.VAPID_SUBJECT = "mailto:a@b.test";
  vi.clearAllMocks();
});

describe("cron routes", () => {
  it("/api/cron/notifications: 401 without or with a wrong secret, 200 JSON counts with it", async () => {
    const { GET } = await import("./notifications/route");
    expect((await GET(req())).status).toBe(401);
    expect((await GET(req("Bearer nope"))).status).toBe(401);
    expect(runDueNotifications).not.toHaveBeenCalled();
    const ok = await GET(req(`Bearer ${SECRET}`));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ ok: true, messagesSent: 0 });
  });
  it("/api/cron/publish-scheduled: 401 then 200 with counts", async () => {
    const { GET } = await import("./publish-scheduled/route");
    expect((await GET(req("Bearer wrong"))).status).toBe(401);
    expect(publishDueArticles).not.toHaveBeenCalled();
    const ok = await GET(req(`Bearer ${SECRET}`));
    expect(ok.status).toBe(200);
    expect(await ok.json()).toMatchObject({ ok: true, articlesPublished: 2, notificationsSent: 1 });
  });
  it("rejects everything when CRON_SECRET is unset", async () => {
    delete process.env.CRON_SECRET;
    const { GET } = await import("./notifications/route");
    expect((await GET(req("Bearer "))).status).toBe(401);
  });
});
