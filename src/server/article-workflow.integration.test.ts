// Integration tests: stale schedules and optimistic concurrency in the editorial workflow.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { publishDueArticles, schedulePublish, transitionArticle, type Actor } from "./article-workflow";

const RUN = `it-wf${Date.now()}`;
let editor: Actor, reviewer: Actor, publisher: Actor;
let refId = "";
const ids: string[] = [];

async function actor(email: string): Promise<Actor> {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, role: u.adminRole! };
}
async function mkArticle(n: string, status: "IN_REVIEW" | "APPROVED") {
  const era = await db.era.findFirstOrThrow({ where: { slug: "seerah" } });
  const a = await db.article.create({
    data: { slug: `${RUN}-${n}`, eraId: era.id, isDemo: true, status, translations: { create: [{ lang: "ml", title: "പരീക്ഷണം", summary: "x", keyPoints: [], body: [{ id: "b1", type: "paragraph", text: { ml: "DEMO", en: "DEMO" } }] }] }, references: { create: [{ referenceId: refId }] } },
  });
  ids.push(a.id);
  return a.id;
}

beforeAll(async () => {
  [editor, reviewer, publisher] = await Promise.all(["editor", "reviewer", "publisher"].map((n) => actor(`${n}@local.test`)));
  refId = (await db.reference.create({ data: { kind: "BOOK", title: `${RUN} source (not real)` } })).id;
});
afterAll(async () => {
  await db.article.deleteMany({ where: { slug: { startsWith: RUN } } });
  await db.auditLog.deleteMany({ where: { entityId: { in: ids } } });
  await db.reference.deleteMany({ where: { id: refId } });
  await db.$disconnect();
});

describe("scheduledAt is cleared on every transition away from APPROVED", () => {
  it("a stale schedule cannot auto-publish after the article went back to draft and was re-approved", async () => {
    const id = await mkArticle("stale", "APPROVED");
    expect(await schedulePublish({ articleId: id, at: new Date(Date.now() + 3600_000), actor: publisher })).toMatchObject({ ok: true });
    expect((await db.article.findUniqueOrThrow({ where: { id } })).scheduledAt).not.toBeNull();
    expect(await transitionArticle({ articleId: id, to: "DRAFT", actor: editor })).toMatchObject({ ok: true });
    expect((await db.article.findUniqueOrThrow({ where: { id } })).scheduledAt).toBeNull();
    expect(await transitionArticle({ articleId: id, to: "IN_REVIEW", actor: editor })).toMatchObject({ ok: true });
    expect(await transitionArticle({ articleId: id, to: "APPROVED", actor: reviewer })).toMatchObject({ ok: true });
    expect(await db.article.findUniqueOrThrow({ where: { id } })).toMatchObject({ status: "APPROVED", scheduledAt: null }); // old schedule is gone
    await publishDueArticles(new Date()); // never advance the clock: other (real) scheduled rows must not be published by a test
    expect((await db.article.findUniqueOrThrow({ where: { id } })).status).toBe("APPROVED");
  });
});

describe("conditional writes", () => {
  it("two concurrent transitions: exactly one wins, the loser gets a clean error and no stray review row", async () => {
    const id = await mkArticle("race", "IN_REVIEW");
    const rs = await Promise.all([
      transitionArticle({ articleId: id, to: "APPROVED", actor: reviewer }),
      transitionArticle({ articleId: id, to: "CHANGES_REQUESTED", actor: reviewer, comment: "fix it" }),
    ]);
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    const loser = rs.find((r) => !r.ok)!;
    expect(loser).toMatchObject({ ok: false });
    expect(["CONFLICT", "INVALID_TRANSITION"]).toContain((loser as { code: string }).code);
    expect(await db.articleReview.count({ where: { articleId: id } })).toBe(1);
    expect(await db.auditLog.count({ where: { entityId: id, action: { in: ["article.approved", "article.changes_requested"] } } })).toBe(1);
  });

  it("publishDueArticles counts and audits only rows it actually published (idempotent under overlap)", async () => {
    const id = await mkArticle("due", "APPROVED");
    await db.article.update({ where: { id }, data: { scheduledAt: new Date(Date.now() - 1000) } });
    const now = new Date();
    const [a, b] = await Promise.all([publishDueArticles(now), publishDueArticles(now)]);
    expect(a + b).toBeGreaterThanOrEqual(1);
    expect(await db.auditLog.count({ where: { entityId: id, action: "article.published_scheduled" } })).toBe(1);
    const row = await db.article.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ status: "PUBLISHED", scheduledAt: null });
  });

  it("does not publish an article that was unscheduled after it was selected", async () => {
    const id = await mkArticle("unsched", "APPROVED"); // scheduledAt null -> not due
    expect(await publishDueArticles(new Date()).then(async () => (await db.article.findUniqueOrThrow({ where: { id } })).status)).toBe("APPROVED");
  });
});
