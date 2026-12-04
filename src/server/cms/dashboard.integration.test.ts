import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { dayKeys, getAnalytics, getBoard, getDashboard, queueOrder } from "./dashboard";
import type { CmsActor } from "./guard";

const RUN = `dash-it-${Date.now()}`;
let admin: CmsActor, editor: CmsActor, publisher: CmsActor, reviewer: CmsActor;
let articleId = "", userId = "", quizId: string | null = null;

async function actor(email: string): Promise<CmsActor> {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, role: u.adminRole! };
}

beforeAll(async () => {
  [editor, reviewer, publisher] = await Promise.all(["editor", "reviewer", "publisher"].map((n) => actor(`${n}@local.test`)));
  admin = await actor(process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@local.test");
  quizId = (await db.quiz.findFirst({ select: { id: true } }))?.id ?? null;
});

afterAll(async () => {
  if (userId) {
    await db.quizAttempt.deleteMany({ where: { userId } });
    await db.articleRating.deleteMany({ where: { userId } });
  }
  await db.article.deleteMany({ where: { slug: RUN } });
  await db.user.deleteMany({ where: { email: `${RUN}@x.test` } });
  await db.searchLog.deleteMany({ where: { query: RUN } });
  await db.donation.deleteMany({ where: { providerRef: RUN } });
  await db.$disconnect();
});

describe("dashboard aggregates", () => {
  it("counts temp rows on top of the seeded baseline", async () => {
    const before = await getDashboard(admin);
    const beforeBoard = await getBoard();
    const era = await db.era.findFirstOrThrow({ where: { slug: "seerah" } });
    const a = await db.article.create({ data: { slug: RUN, eraId: era.id, isDemo: true, status: "IN_REVIEW", translations: { create: [{ lang: "ml", title: `T ${RUN}`, keyPoints: [] }] } } });
    articleId = a.id;
    userId = (await db.user.create({ data: { email: `${RUN}@x.test` } })).id;
    await db.articleRating.create({ data: { userId, articleId, helpful: true } });
    if (quizId) await db.quizAttempt.create({ data: { userId, quizId, score: 1, total: 2, answers: [] } });
    await db.searchLog.createMany({ data: [{ query: RUN, results: 0 }, { query: RUN, results: 0 }, { query: RUN, results: 0 }, { query: RUN, results: 4 }] });
    await db.donation.createMany({ data: [{ amountInr: 100, status: "PAID", providerRef: RUN }, { amountInr: 23, status: "PAID", providerRef: RUN }, { amountInr: 999, status: "PENDING", providerRef: RUN }] });

    const after = await getDashboard(admin);
    expect(after.reviewCount).toBe(before.reviewCount + 1);
    expect(after.users).toBe(before.users! + 1);
    expect(after.usersMonth).toBe(before.usersMonth! + 1);
    if (quizId) expect(after.attemptsMonth).toBe(before.attemptsMonth! + 1);
    expect(after.donationsInr).toBe(before.donationsInr! + 123); // PENDING excluded
    expect(after.noResults!.find((n) => n.query === RUN)?.count).toBe(3); // results>0 excluded
    expect(after.helpful!.some((h) => h.id === articleId)).toBe(true);
    const col = (await getBoard()).find((c) => c.status === "IN_REVIEW")!;
    expect(col.count).toBe(beforeBoard.find((c) => c.status === "IN_REVIEW")!.count + 1);
    expect(col.items.length).toBeLessThanOrEqual(5);
    expect(after.board.map((c) => c.status)).toHaveLength(7);
    expect(after.pending.some((p) => p.title === `T ${RUN}`)).toBe(true); // newest first, title from the ml translation
  });

  it("hides blocks the role cannot use and orders queues by role", async () => {
    const e = await getDashboard(editor);
    expect(e.users).toBeNull();
    expect(e.donationsInr).toBeNull();
    expect(e.activity).toBeNull();
    expect(e.reportQueue).not.toBeNull(); // editor has report.manage
    const p = await getDashboard(publisher);
    expect(p.users).not.toBeNull();
    expect(p.reportQueue).toBeNull();
    expect(queueOrder("PUBLISHER")).toEqual(["ready", "pending"]);
    expect(queueOrder(reviewer.role)).toEqual(["pending", "ready"]);
  });
});

describe("analytics", () => {
  it("denies roles without analytics.view and buckets by day", async () => {
    expect((await getAnalytics(editor, 7)).ok).toBe(false);
    const a = await getAnalytics(admin, 7);
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.days).toHaveLength(7);
    expect(a.searches).toHaveLength(7);
    expect(a.noResultSeries.reduce((s, x) => s + x.value, 0)).toBeGreaterThanOrEqual(3);
    expect(a.donations.reduce((s, x) => s + x.value, 0)).toBeGreaterThanOrEqual(123);
    expect(dayKeys(30)).toHaveLength(30);
  });
});
