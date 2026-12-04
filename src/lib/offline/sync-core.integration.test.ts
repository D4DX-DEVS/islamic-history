// Integration test against the local PostgreSQL (needs db:up + db:seed). Creates a throwaway user and removes everything it made.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { applyOps, batchSchema, MAX_OPS, mergeBookmarks } from "./sync-core";

const RUN = `sync-it-${Date.now()}`;
let userId = "", otherId = "", articleSlug = "", articleId = "", quizSlug = "", quizTotal = 0;

beforeAll(async () => {
  userId = (await db.user.create({ data: { email: `${RUN}-a@local.test`, name: RUN } })).id;
  otherId = (await db.user.create({ data: { email: `${RUN}-b@local.test`, name: RUN } })).id;
  const a = await db.article.findFirstOrThrow({ where: { status: "PUBLISHED" }, select: { id: true, slug: true } });
  articleSlug = a.slug; articleId = a.id;
  const q = await db.quiz.findFirst({ where: { published: true, questions: { some: {} } }, include: { _count: { select: { questions: true } } } });
  if (q) { quizSlug = q.slug; quizTotal = q._count.questions; }
});

afterAll(async () => {
  await db.user.deleteMany({ where: { id: { in: [userId, otherId] } } }); // cascades bookmarks, attempts, progress
});

const bm = (key: string, desired: boolean, slug = articleSlug) => ({ key, kind: "bookmark", target: "ARTICLE", slug, desired });

describe("syncOps core", () => {
  it("rejects batches over 100 ops", () => {
    expect(batchSchema.safeParse({ ops: Array.from({ length: MAX_OPS + 1 }, () => ({})) }).success).toBe(false);
    expect(batchSchema.safeParse({ ops: [] }).success).toBe(true);
  });

  it("bookmark ops are idempotent set-state and scoped to the user", async () => {
    const r1 = await applyOps(userId, [bm("key-aaaaaaaa", true)]);
    const r2 = await applyOps(userId, [bm("key-aaaaaaaa", true)]);
    expect(r1[0].ok && r2[0].ok).toBe(true);
    expect(await db.bookmark.count({ where: { userId, articleId } })).toBe(1);
    expect(await db.bookmark.count({ where: { userId: otherId, articleId } })).toBe(0);
    await applyOps(userId, [bm("key-bbbbbbbb", false)]);
    expect(await db.bookmark.count({ where: { userId, articleId } })).toBe(0);
  });

  it("returns per-op results: invalid and unknown slugs do not fail the batch", async () => {
    const r = await applyOps(userId, [{ key: "bad", kind: "nope" }, bm("key-cccccccc", true, "does-not-exist-xyz"), bm("key-dddddddd", true)]);
    expect(r.map((x) => x.code ?? "ok")).toEqual(["INVALID", "NOT_FOUND", "ok"]);
  });

  it("duplicate keys in one batch are applied once", async () => {
    await applyOps(userId, [bm("key-eeeeeeee", false)]);
    const r = await applyOps(userId, [bm("key-ffffffff", true), bm("key-ffffffff", true)]);
    expect(r.every((x) => x.ok)).toBe(true);
    expect(await db.bookmark.count({ where: { userId, articleId } })).toBe(1);
  });

  it("progress only moves forward", async () => {
    await applyOps(userId, [{ key: "prog-aaaaaaaa", kind: "progress", slug: articleSlug, percent: 70, completed: false }]);
    await applyOps(userId, [{ key: "prog-bbbbbbbb", kind: "progress", slug: articleSlug, percent: 20, completed: false }]);
    expect((await db.readingProgress.findFirstOrThrow({ where: { userId, articleId } })).percent).toBe(70);
  });

  it("quiz attempts are deduped by op key and validated against the quiz", async () => {
    if (!quizSlug) return; // no seeded quiz: nothing to assert
    const op = { key: "quiz-aaaaaaaa", kind: "quiz", quizSlug, score: quizTotal, total: quizTotal };
    await applyOps(userId, [op]);
    await applyOps(userId, [op]);
    expect(await db.quizAttempt.count({ where: { userId } })).toBe(1);
    const bad = await applyOps(userId, [{ ...op, key: "quiz-bbbbbbbb", total: quizTotal + 1 }]);
    expect(bad[0].code).toBe("INVALID");
  });
});

describe("mergeBookmarks", () => {
  it("dedupes, skips unknown slugs, never removes existing bookmarks, and is repeatable", async () => {
    await db.bookmark.deleteMany({ where: { userId } });
    const items = [{ target: "ARTICLE" as const, slug: articleSlug }, { target: "ARTICLE" as const, slug: articleSlug }, { target: "ARTICLE" as const, slug: "nope-nope" }];
    expect(await mergeBookmarks(userId, items)).toEqual({ merged: 1, skipped: 1 });
    expect(await mergeBookmarks(userId, items)).toEqual({ merged: 0, skipped: 1 });
    expect(await db.bookmark.count({ where: { userId } })).toBe(1);
  });
});
