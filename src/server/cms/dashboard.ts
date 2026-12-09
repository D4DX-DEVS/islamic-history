import type { AdminRole, ArticleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { mostRead } from "../library/most-read";
import type { CmsActor } from "./guard";

// Dashboard + analytics aggregates (FR-93/FR-102). Counts only, never per-user data. Each block is computed only if the role may use it.
export const BOARD_STATUSES: ArticleStatus[] = ["DRAFT", "IN_TRANSLATION", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED", "PUBLISHED", "ARCHIVED"];
const DAY = 86_400_000;

export type ArticleChip = { id: string; slug: string; title: string; status: ArticleStatus; updatedAt: Date };

async function latestArticles(status: ArticleStatus, take: number): Promise<ArticleChip[]> {
  const rows = await db.article.findMany({
    where: { status }, orderBy: { updatedAt: "desc" }, take,
    select: { id: true, slug: true, status: true, updatedAt: true, translations: { where: { lang: "ml" }, select: { title: true } } },
  });
  return rows.map((r) => ({ id: r.id, slug: r.slug, status: r.status, updatedAt: r.updatedAt, title: r.translations[0]?.title ?? r.slug }));
}

export async function getBoard() {
  const counts = await db.article.groupBy({ by: ["status"], _count: { _all: true } });
  const cols = await Promise.all(BOARD_STATUSES.map(async (status) => ({
    status, count: counts.find((c) => c.status === status)?._count._all ?? 0, items: await latestArticles(status, 5),
  })));
  return cols;
}

export const startOfMonth = (now: Date) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

export async function noResultSearches(since: Date, take = 10) {
  const g = await db.searchLog.groupBy({ by: ["query"], where: { results: 0, createdAt: { gte: since } }, _count: { _all: true }, orderBy: [{ _count: { query: "desc" } }, { query: "asc" }], take });
  return g.map((x) => ({ query: x.query, count: x._count._all }));
}

export async function mostHelpful(take = 5) {
  const g = await db.articleRating.groupBy({ by: ["articleId"], where: { helpful: true }, _count: { _all: true }, orderBy: [{ _count: { articleId: "desc" } }, { articleId: "asc" }], take });
  const arts = await db.article.findMany({ where: { id: { in: g.map((x) => x.articleId) } }, select: { id: true, slug: true, translations: { where: { lang: "ml" }, select: { title: true } } } });
  return g.map((x) => { const a = arts.find((y) => y.id === x.articleId); return { id: x.articleId, slug: a?.slug ?? "", title: a?.translations[0]?.title ?? a?.slug ?? "(deleted)", helpful: x._count._all }; });
}

export async function paidDonationsInr(since?: Date) {
  const r = await db.donation.aggregate({ where: { status: "PAID", ...(since ? { createdAt: { gte: since } } : {}) }, _sum: { amountInr: true } });
  return r._sum.amountInr ?? 0;
}

/** Order of the two review queues depends on the role (reviewers first look at IN_REVIEW, publishers at APPROVED). */
export function queueOrder(role: AdminRole): ("pending" | "ready")[] {
  return role === "PUBLISHER" ? ["ready", "pending"] : ["pending", "ready"];
}

export async function getDashboard(actor: CmsActor, now = new Date()) {
  const monthStart = startOfMonth(now);
  const since30 = new Date(now.getTime() - 30 * DAY);
  const analytics = can(actor.role, "analytics.view");
  const [publishedCount, reviewCount, board, pending, ready, activity, reports, noResults, helpful, donations, users, usersMonth, attemptsMonth, mostReadList] = await Promise.all([
    db.article.count({ where: { status: "PUBLISHED" } }),
    db.article.count({ where: { status: "IN_REVIEW" } }),
    getBoard(),
    latestArticles("IN_REVIEW", 5),
    latestArticles("APPROVED", 5),
    can(actor.role, "audit.view")
      ? db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { actor: { select: { name: true, email: true } } } })
      : Promise.resolve(null),
    can(actor.role, "report.manage")
      ? Promise.all([
          db.feedback.count({ where: { status: "NEW" } }),
          db.feedback.findMany({ where: { status: "NEW" }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, kind: true, comment: true, createdAt: true, article: { select: { slug: true } } } }),
        ])
      : Promise.resolve(null),
    analytics ? noResultSearches(since30) : Promise.resolve(null),
    analytics ? mostHelpful() : Promise.resolve(null),
    analytics ? paidDonationsInr() : Promise.resolve(null),
    analytics ? db.user.count({ where: { deletedAt: null } }) : Promise.resolve(null),
    analytics ? db.user.count({ where: { deletedAt: null, createdAt: { gte: monthStart } } }) : Promise.resolve(null),
    analytics ? db.quizAttempt.count({ where: { createdAt: { gte: monthStart } } }) : Promise.resolve(null),
    analytics ? mostRead(since30) : Promise.resolve(null),
  ]);
  return {
    publishedCount, reviewCount, board, pending, ready, order: queueOrder(actor.role),
    activity, reportQueue: reports ? { newCount: reports[0], items: reports[1] } : null,
    noResults, helpful, mostRead: mostReadList, donationsInr: donations, users, usersMonth, attemptsMonth,
  };
}

// ───────── Analytics (date-range) ─────────
export type RangeDays = 7 | 30 | 90;
export const parseRange = (v: string | undefined): RangeDays => (v === "7" ? 7 : v === "90" ? 90 : 30);
export type Series = { day: string; value: number }[];

const TZ = "Asia/Kolkata";
export const istDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD

export function dayKeys(days: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i--) out.push(istDay(new Date(now.getTime() - i * DAY)));
  return out;
}

// One aggregation per collection: bucket rows by their Asia/Kolkata calendar day. `extra` is a fixed MongoDB filter (never user input).
type RawAggregator = { aggregateRaw(a: { pipeline: object[] }): Promise<unknown> };
const TABLES: Record<"user" | "quiz" | "search" | "report" | "donation", RawAggregator> = {
  user: db.user, quiz: db.quizAttempt, search: db.searchLog, report: db.feedback, donation: db.donation,
};

async function daily(table: keyof typeof TABLES, since: Date, days: string[], extra: Record<string, unknown> = {}, sumField?: string): Promise<Series> {
  const rows = (await TABLES[table].aggregateRaw({
    pipeline: [
      { $match: { createdAt: { $gte: { $date: since.toISOString() } }, ...extra } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } }, n: { $sum: sumField ? { $ifNull: [`$${sumField}`, 0] } : 1 } } },
    ],
  })) as { _id: string; n: number }[];
  const m = new Map(rows.map((r) => [r._id, Number(r.n)]));
  return days.map((day) => ({ day, value: m.get(day) ?? 0 }));
}

export async function getAnalytics(actor: CmsActor, range: RangeDays, now = new Date()) {
  if (!can(actor.role, "analytics.view")) return { ok: false as const, code: "FORBIDDEN" as const };
  const days = dayKeys(range, now);
  const since = new Date(`${days[0]}T00:00:00+05:30`);
  const [newUsers, quizAttempts, searches, noResultSeries, reports, donations, topNoResults, helpful, reportsByKind, ratings] = await Promise.all([
    daily("user", since, days, { deletedAt: null }),
    daily("quiz", since, days),
    daily("search", since, days),
    daily("search", since, days, { results: 0 }),
    daily("report", since, days),
    daily("donation", since, days, { status: "PAID" }, "amountInr"),
    noResultSearches(since, 10),
    mostHelpful(10),
    db.feedback.groupBy({ by: ["kind"], where: { createdAt: { gte: since } }, _count: { _all: true }, orderBy: { kind: "asc" } }),
    db.articleRating.groupBy({ by: ["helpful"], _count: { _all: true } }),
  ]);
  return {
    ok: true as const, range, days, since,
    newUsers, quizAttempts, searches, noResultSeries, reports, donations,
    topNoResults, helpful, reportsByKind: reportsByKind.map((r) => ({ kind: r.kind, count: r._count._all })),
    ratings: { helpful: ratings.find((r) => r.helpful)?._count._all ?? 0, notHelpful: ratings.find((r) => !r.helpful)?._count._all ?? 0 },
  };
}

export const sum = (s: Series) => s.reduce((a, b) => a + b.value, 0);
