import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";

// Server side of the offline outbox (FR-70) and guest-library merge (FR-02/04). All writes are scoped to `userId`.
export const MAX_OPS = 100;
const key = z.string().regex(/^[A-Za-z0-9_-]{8,80}$/);
const slug = z.string().min(1).max(200);
const target = z.enum(["ARTICLE", "PERSON", "EVENT", "PLACE"]);

export const opSchema = z.discriminatedUnion("kind", [
  z.object({ key, kind: z.literal("bookmark"), target, slug, desired: z.boolean() }),
  z.object({ key, kind: z.literal("quiz"), quizSlug: slug, score: z.number().int().min(0).max(1000), total: z.number().int().min(1).max(1000) }),
  z.object({ key, kind: z.literal("progress"), slug, percent: z.number().int().min(0).max(100), completed: z.boolean() }),
]);
export const batchSchema = z.object({ ops: z.array(z.unknown()).max(MAX_OPS) });
export const mergeSchema = z.object({ bookmarks: z.array(z.object({ target, slug })).max(500) });

export type SyncOp = z.infer<typeof opSchema>;
export type OpOutcome = { key: string; ok: boolean; code?: string };

const COL = { ARTICLE: "articleId", PERSON: "personId", EVENT: "eventId", PLACE: "placeId" } as const;

/** Existing + published entity id, or null. */
async function entityId(t: keyof typeof COL, s: string): Promise<string | null> {
  const r =
    t === "ARTICLE" ? await db.article.findFirst({ where: { slug: s, status: "PUBLISHED" }, select: { id: true } })
    : t === "PERSON" ? await db.person.findUnique({ where: { slug: s }, select: { id: true } })
    : t === "EVENT" ? await db.event.findUnique({ where: { slug: s }, select: { id: true } })
    : await db.place.findUnique({ where: { slug: s }, select: { id: true } });
  return r?.id ?? null;
}

/** Sets (not toggles) the bookmark state: replaying the same op twice is harmless. */
export async function setBookmark(userId: string, t: keyof typeof COL, s: string, desired: boolean): Promise<"ok" | "NOT_FOUND"> {
  const id = await entityId(t, s);
  if (!id) return "NOT_FOUND";
  const where = { userId, [COL[t]]: id };
  if (!desired) { await db.bookmark.deleteMany({ where }); return "ok"; }
  if (await db.bookmark.findFirst({ where, select: { id: true } })) return "ok";
  try {
    await db.bookmark.create({ data: { userId, target: t, [COL[t]]: id } });
  } catch (e) {
    if ((e as { code?: string })?.code !== "P2002") throw e; // concurrent duplicate: already bookmarked
  }
  return "ok";
}

async function applyOne(userId: string, op: SyncOp): Promise<OpOutcome> {
  if (op.kind === "bookmark") {
    const r = await setBookmark(userId, op.target, op.slug, op.desired);
    return r === "ok" ? { key: op.key, ok: true } : { key: op.key, ok: false, code: r };
  }
  if (op.kind === "quiz") {
    const quiz = await db.quiz.findFirst({ where: { slug: op.quizSlug, published: true }, include: { _count: { select: { questions: true } } } });
    if (!quiz) return { key: op.key, ok: false, code: "NOT_FOUND" };
    if (op.total !== quiz._count.questions) return { key: op.key, ok: false, code: "INVALID" };
    const dup = ((await db.quizAttempt.findRaw({ filter: { userId, quizId: quiz.id, "answers.opKey": op.key }, options: { projection: { _id: 1 }, limit: 1 } })) as unknown as unknown[]).length > 0;
    if (!dup) await db.quizAttempt.create({ data: { userId, quizId: quiz.id, score: Math.min(op.score, quiz._count.questions), total: quiz._count.questions, answers: { opKey: op.key } } });
    return { key: op.key, ok: true };
  }
  const a = await db.article.findFirst({ where: { slug: op.slug, status: "PUBLISHED" }, select: { id: true } });
  if (!a) return { key: op.key, ok: false, code: "NOT_FOUND" };
  const prev = await db.readingProgress.findUnique({ where: { userId_articleId: { userId, articleId: a.id } } });
  const percent = Math.max(prev?.percent ?? 0, op.percent); // progress never goes backwards
  const completed = (prev?.completed ?? false) || op.completed;
  await db.readingProgress.upsert({
    where: { userId_articleId: { userId, articleId: a.id } },
    update: { percent, completed },
    create: { userId, articleId: a.id, percent, completed },
  });
  return { key: op.key, ok: true };
}

/** Validates each op independently (one bad op does not fail the batch) and applies them in order. Duplicate keys run once. */
export async function applyOps(userId: string, raw: unknown[]): Promise<OpOutcome[]> {
  const out: OpOutcome[] = [];
  const seen = new Map<string, OpOutcome>();
  for (const item of raw.slice(0, MAX_OPS)) {
    const p = opSchema.safeParse(item);
    if (!p.success) { out.push({ key: String((item as { key?: unknown })?.key ?? ""), ok: false, code: "INVALID" }); continue; }
    const prior = seen.get(p.data.key);
    if (prior) { out.push(prior); continue; }
    let res: OpOutcome;
    try { res = await applyOne(userId, p.data); } catch { res = { key: p.data.key, ok: false, code: "SERVER_ERROR" }; }
    seen.set(p.data.key, res);
    out.push(res);
  }
  return out;
}

/** Merge guest bookmarks into the account: dedupes, drops unknown/unpublished slugs. Existing bookmarks are never removed. */
export async function mergeBookmarks(userId: string, items: { target: keyof typeof COL; slug: string }[]): Promise<{ merged: number; skipped: number }> {
  const uniq = new Map<string, { target: keyof typeof COL; slug: string }>();
  for (const i of items) uniq.set(`${i.target}:${i.slug}`, i);
  let merged = 0, skipped = 0;
  for (const i of uniq.values()) {
    const id = await entityId(i.target, i.slug);
    if (!id) { skipped++; continue; }
    const had = await db.bookmark.findFirst({ where: { userId, [COL[i.target]]: id }, select: { id: true } });
    const r = await setBookmark(userId, i.target, i.slug, true);
    if (r === "ok" && !had) merged++;
    else if (r !== "ok") skipped++;
  }
  return { merged, skipped };
}
