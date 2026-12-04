import "server-only";
import type { AdminRole, ArticleStatus, Lang, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { canTransition } from "@/lib/workflow";
import { invalidateSearchIndex } from "@/lib/search/service";

export type Actor = { id: string; role: AdminRole };
export type WorkflowError =
  | { ok: false; code: "NOT_FOUND" | "FORBIDDEN_ROLE" | "INVALID_TRANSITION" | "NOT_APPROVED" | "COMMENT_REQUIRED" | "MISSING_SOURCES" | "MISSING_CONTENT" | "NOT_EDITABLE" | "CONFLICT"; error: string };
export type WorkflowOk<T = object> = { ok: true } & T;

const fail = (code: WorkflowError["code"], error: string): WorkflowError => ({ ok: false, code, error });
const EDITABLE: ArticleStatus[] = ["DRAFT", "IN_TRANSLATION", "CHANGES_REQUESTED"];

async function audit(tx: Prisma.TransactionClient, actor: Actor, action: string, articleId: string, detail?: Prisma.InputJsonValue) {
  await tx.auditLog.create({ data: { actorId: actor.id, action, entity: "Article", entityId: articleId, detail } });
}

async function snapshot(tx: Prisma.TransactionClient, articleId: string, actor: Actor, version: number) {
  const a = await tx.article.findUniqueOrThrow({ where: { id: articleId }, include: { translations: true } });
  const author = await tx.user.findUnique({ where: { id: actor.id }, select: { name: true } });
  await tx.articleVersion.create({ data: { articleId, version, authorId: actor.id, authorName: author?.name, snapshot: { status: a.status, translations: a.translations } as unknown as Prisma.InputJsonValue } });
}

/** Move an article through the editorial workflow. The review gate (FR-90) is enforced here, server-side, for every caller. */
export async function transitionArticle(input: { articleId: string; to: ArticleStatus; actor: Actor; comment?: string; anchor?: string }): Promise<WorkflowOk<{ status: ArticleStatus }> | WorkflowError> {
  const { articleId, to, actor } = input;
  return db.$transaction(async (tx) => {
    const a = await tx.article.findUnique({ where: { id: articleId }, include: { translations: true, references: { select: { referenceId: true } } } });
    if (!a) return fail("NOT_FOUND", "Article not found.");
    const gate = canTransition(a.status, to, actor.role);
    if (!gate.ok) return fail(gate.code, gate.error);

    const ml = a.translations.find((t) => t.lang === "ml");
    if (to === "IN_REVIEW" && (!ml || !ml.title.trim() || !ml.body)) return fail("MISSING_CONTENT", "A Malayalam title and body are required before review.");
    if (to === "CHANGES_REQUESTED" && !input.comment?.trim()) return fail("COMMENT_REQUIRED", "Explain what needs to change.");
    // FRD §9: every article must cite its sources before it can be approved.
    if (to === "APPROVED" && a.references.length === 0) return fail("MISSING_SOURCES", "Add at least one source reference before approval.");

    const now = new Date();
    // Conditional write: only succeeds if nobody moved the article since we read it. scheduledAt is cleared on EVERY transition, so a
    // stale schedule can never auto-publish an article that was pulled back to draft and later re-approved.
    const moved = await tx.article.updateMany({
      where: { id: articleId, status: a.status },
      data: { status: to, scheduledAt: null, ...(to === "PUBLISHED" ? { publishedAt: now } : {}) },
    });
    if (moved.count !== 1) return fail("CONFLICT", "This article was changed by someone else. Reload and try again.");
    if (to === "APPROVED" || to === "CHANGES_REQUESTED") {
      await tx.articleReview.create({ data: { articleId, reviewerId: actor.id, version: a.version, verdict: to, body: input.comment?.trim() || null, anchor: input.anchor ?? null } });
    }
    await audit(tx, actor, `article.${to.toLowerCase()}`, articleId, { from: a.status, to, version: a.version });
    return { ok: true as const, status: to };
  }).then((r) => { if (r.ok) invalidateSearchIndex(); return r; }); // new/unpublished content must show in search immediately
}

/** Schedule publication of an APPROVED article (FR-92). Only publishers; never for unapproved content. */
export async function schedulePublish(input: { articleId: string; at: Date; actor: Actor }): Promise<WorkflowOk | WorkflowError> {
  if (!can(input.actor.role, "article.publish")) return fail("FORBIDDEN_ROLE", "Your role cannot publish.");
  return db.$transaction(async (tx) => {
    const a = await tx.article.findUnique({ where: { id: input.articleId } });
    if (!a) return fail("NOT_FOUND", "Article not found.");
    if (a.status !== "APPROVED") return fail("NOT_APPROVED", "Content must be approved by a reviewer first.");
    if (input.at.getTime() <= Date.now()) return fail("INVALID_TRANSITION", "Schedule a time in the future.");
    await tx.article.update({ where: { id: a.id }, data: { scheduledAt: input.at } });
    await audit(tx, input.actor, "article.schedule", a.id, { at: input.at.toISOString() });
    return { ok: true as const };
  });
}

/** Cron/worker entry: publishes APPROVED articles whose scheduled time has passed. Returns how many were published. */
export async function publishDueArticles(now = new Date()): Promise<number> {
  const due = await db.article.findMany({ where: { status: "APPROVED", scheduledAt: { lte: now } }, select: { id: true } });
  let published = 0;
  for (const { id } of due) {
    const won = await db.$transaction(async (tx) => {
      // Re-check the conditions in the write itself: a concurrent unschedule/transition makes this a no-op (and no audit row).
      const r = await tx.article.updateMany({ where: { id, status: "APPROVED", scheduledAt: { lte: now } }, data: { status: "PUBLISHED", publishedAt: now, scheduledAt: null } });
      if (r.count !== 1) return false;
      await tx.auditLog.create({ data: { actorId: null, action: "article.published_scheduled", entity: "Article", entityId: id } });
      return true;
    });
    if (won) published++;
  }
  if (published) invalidateSearchIndex();
  return published;
}

export type ContentPatch = { title?: string; summary?: string; keyPoints?: string[]; body?: Prisma.InputJsonValue };

/** Save an edit to one language. Roles: editors edit any language; translators only English. Only draft-like statuses are editable. */
export async function saveArticleContent(input: { articleId: string; lang: Lang; patch: ContentPatch; actor: Actor }): Promise<WorkflowOk<{ version: number }> | WorkflowError> {
  const { articleId, lang, patch, actor } = input;
  if (!can(actor.role, lang === "ml" ? "article.edit.ml" : "article.edit.en")) return fail("FORBIDDEN_ROLE", "Your role cannot edit this language.");
  return db.$transaction(async (tx) => {
    const a = await tx.article.findUnique({ where: { id: articleId } });
    if (!a) return fail("NOT_FOUND", "Article not found.");
    if (!EDITABLE.includes(a.status)) return fail("NOT_EDITABLE", "Move the article back to Draft before editing.");
    const version = a.version + 1;
    await tx.articleTranslation.upsert({
      where: { articleId_lang: { articleId, lang } },
      create: { articleId, lang, title: patch.title ?? "", summary: patch.summary, keyPoints: patch.keyPoints ?? [], body: patch.body ?? undefined, status: "IN_PROGRESS", translatedById: lang === "en" ? actor.id : undefined },
      update: { ...(patch.title !== undefined ? { title: patch.title } : {}), ...(patch.summary !== undefined ? { summary: patch.summary } : {}), ...(patch.keyPoints ? { keyPoints: patch.keyPoints } : {}), ...(patch.body !== undefined ? { body: patch.body } : {}) },
    });
    await tx.article.update({ where: { id: articleId }, data: { version } });
    await snapshot(tx, articleId, actor, version); // FR-87 version history
    await audit(tx, actor, "article.update", articleId, { lang, version });
    return { ok: true as const, version };
  });
}

/** FR-87: restore an older version as a new version. */
export async function restoreVersion(input: { articleId: string; version: number; actor: Actor }): Promise<WorkflowOk<{ version: number }> | WorkflowError> {
  const { articleId, actor } = input;
  if (!can(actor.role, "article.edit.ml")) return fail("FORBIDDEN_ROLE", "Your role cannot restore versions.");
  return db.$transaction(async (tx) => {
    const a = await tx.article.findUnique({ where: { id: articleId } });
    if (!a) return fail("NOT_FOUND", "Article not found.");
    if (!EDITABLE.includes(a.status)) return fail("NOT_EDITABLE", "Move the article back to Draft before restoring.");
    const v = await tx.articleVersion.findUnique({ where: { articleId_version: { articleId, version: input.version } } });
    if (!v) return fail("NOT_FOUND", "Version not found.");
    const snap = v.snapshot as unknown as { translations: Prisma.ArticleTranslationUncheckedCreateInput[] };
    for (const t of snap.translations) {
      await tx.articleTranslation.upsert({
        where: { articleId_lang: { articleId, lang: t.lang } },
        create: { articleId, lang: t.lang, title: t.title, summary: t.summary, keyPoints: (t.keyPoints as string[]) ?? [], body: (t.body ?? undefined) as Prisma.InputJsonValue | undefined, status: t.status },
        update: { title: t.title, summary: t.summary, keyPoints: (t.keyPoints as string[]) ?? [], body: (t.body ?? undefined) as Prisma.InputJsonValue | undefined },
      });
    }
    const version = a.version + 1;
    await tx.article.update({ where: { id: articleId }, data: { version } });
    await snapshot(tx, articleId, actor, version);
    await audit(tx, actor, "article.restore", articleId, { restoredFrom: input.version, version });
    return { ok: true as const, version };
  });
}
