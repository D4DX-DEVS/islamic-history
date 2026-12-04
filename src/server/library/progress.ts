import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { settingsSchema } from "@/lib/settings-schema";

export const HISTORY_DEDUPE_MS = 30 * 60_000;
export const COMPLETE_AT = 90;

export const clampPercent = (n: number) => (Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0);

/** Pure: progress never decreases; completed is sticky and set at >= 90 %. */
export function nextProgress(prev: { percent: number; completed: boolean } | null, incoming: number) {
  const percent = Math.max(prev?.percent ?? 0, clampPercent(incoming));
  return { percent, completed: !!prev?.completed || percent >= COMPLETE_AT };
}

export function isOptedOut(settings: unknown): boolean {
  const p = settingsSchema.safeParse(settings ?? {});
  return p.success ? p.data.analyticsOptOut : false;
}

async function publishedId(slug: string) {
  return (await db.article.findFirst({ where: { slug, status: "PUBLISHED" }, select: { id: true } }))?.id ?? null;
}

/** One ReadingHistory row per user+article per 30 min. Skipped when the user opted out of analytics (history feeds the "most read" aggregate). */
export async function recordView(userId: string, slug: string, settings: unknown, now = new Date()): Promise<{ ok: true; recorded: boolean; percent: number } | { ok: false; code: "NOT_FOUND" }> {
  const articleId = await publishedId(slug);
  if (!articleId) return { ok: false, code: "NOT_FOUND" };
  const prog = await db.readingProgress.findUnique({ where: { userId_articleId: { userId, articleId } }, select: { percent: true } });
  if (isOptedOut(settings)) return { ok: true, recorded: false, percent: prog?.percent ?? 0 };
  const recent = await db.readingHistory.findFirst({ where: { userId, articleId, readAt: { gt: new Date(now.getTime() - HISTORY_DEDUPE_MS) } }, select: { id: true } });
  if (recent) return { ok: true, recorded: false, percent: prog?.percent ?? 0 };
  await db.readingHistory.create({ data: { userId, articleId, readAt: now } });
  return { ok: true, recorded: true, percent: prog?.percent ?? 0 };
}

/** Own progress is always stored (even when opted out). Atomic and monotonic. */
export async function saveProgress(userId: string, slug: string, percent: number): Promise<{ ok: true; percent: number; completed: boolean } | { ok: false; code: "NOT_FOUND" }> {
  const articleId = await publishedId(slug);
  if (!articleId) return { ok: false, code: "NOT_FOUND" };
  const pct = clampPercent(percent);
  if (pct >= 1) {
    const n = nextProgress(null, pct);
    try {
      await db.readingProgress.create({ data: { userId, articleId, percent: n.percent, completed: n.completed } });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
      await db.readingProgress.updateMany({ where: { userId, articleId, percent: { lt: pct } }, data: { percent: pct, ...(pct >= COMPLETE_AT ? { completed: true } : {}) } });
    }
  }
  const row = await db.readingProgress.findUnique({ where: { userId_articleId: { userId, articleId } } });
  return { ok: true, percent: row?.percent ?? 0, completed: row?.completed ?? false };
}

export type ContinueItem = { slug: string; title: { ml: string; en: string }; percent: number; updatedAt: Date };

/** Last unfinished article (percent 1..89, not completed, still published). */
export async function getContinueReading(userId: string): Promise<ContinueItem | null> {
  const r = await db.readingProgress.findFirst({
    where: { userId, completed: false, percent: { gt: 0 }, article: { status: "PUBLISHED" } },
    orderBy: { updatedAt: "desc" },
    select: { percent: true, updatedAt: true, article: { select: { slug: true, translations: { select: { lang: true, title: true } } } } },
  });
  if (!r) return null;
  const t = r.article.translations;
  const ml = t.find((x) => x.lang === "ml")?.title, en = t.find((x) => x.lang === "en")?.title;
  return { slug: r.article.slug, title: { ml: ml || en || r.article.slug, en: en || ml || r.article.slug }, percent: r.percent, updatedAt: r.updatedAt };
}
