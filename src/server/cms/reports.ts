import { z } from "zod";
import type { FeedbackKind, FeedbackStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import type { CmsActor, CmsResult } from "./guard";

// Error-report queue (FR-75/77/78 -> FR-93). Feedback has no note column, so notes live in AuditLog.detail (timeline).
const fail = (code: string, error: string): CmsResult<never> => ({ ok: false, code, error });
export const REPORT_PAGE_SIZE = 20;

export const REPORT_STATUSES: FeedbackStatus[] = ["NEW", "ASSIGNED", "IN_PROGRESS", "FIXED", "CLOSED"];
export const REPORT_KINDS: FeedbackKind[] = ["ERROR_FACT", "ERROR_SPELLING", "ERROR_TRANSLATION", "ERROR_MEDIA", "TOPIC_SUGGESTION", "GENERAL"];

/** NEW->ASSIGNED->IN_PROGRESS->FIXED->CLOSED, plus close-early and reopen. ASSIGNED/IN_PROGRESS need an assignee. */
export const REPORT_TRANSITIONS: Record<FeedbackStatus, FeedbackStatus[]> = {
  NEW: ["ASSIGNED", "CLOSED"],
  ASSIGNED: ["IN_PROGRESS", "NEW", "CLOSED"],
  IN_PROGRESS: ["FIXED", "ASSIGNED", "CLOSED"],
  FIXED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: ["IN_PROGRESS", "NEW"],
};
const NEEDS_ASSIGNEE: FeedbackStatus[] = ["ASSIGNED", "IN_PROGRESS"];

const noteSchema = z.string().trim().min(1, "Write a note.").max(2000, "Note is too long (max 2000).");
const idSchema = z.string().min(1).max(64);

const guard = (actor: CmsActor) => (can(actor.role, "report.manage") ? null : fail("FORBIDDEN", "You cannot manage error reports."));

export type ReportFilters = { status?: string; kind?: string; article?: string; q?: string; page?: number };

export function reportWhere(f: ReportFilters): Prisma.FeedbackWhereInput {
  const where: Prisma.FeedbackWhereInput = {};
  if (f.status && (REPORT_STATUSES as string[]).includes(f.status)) where.status = f.status as FeedbackStatus;
  if (f.kind && (REPORT_KINDS as string[]).includes(f.kind)) where.kind = f.kind as FeedbackKind;
  if (f.article) where.article = { slug: f.article };
  const q = f.q?.trim().slice(0, 100);
  if (q) where.OR = [{ comment: { contains: q, mode: "insensitive" } }, { selectedText: { contains: q, mode: "insensitive" } }, { contactName: { contains: q, mode: "insensitive" } }];
  return where;
}

export async function listReports(actor: CmsActor, f: ReportFilters) {
  const denied = guard(actor);
  if (denied) return denied;
  const where = reportWhere(f);
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const [total, rows, articles] = await Promise.all([
    db.feedback.count({ where }),
    db.feedback.findMany({
      where, orderBy: { createdAt: "desc" }, skip: (page - 1) * REPORT_PAGE_SIZE, take: REPORT_PAGE_SIZE,
      select: { id: true, kind: true, status: true, comment: true, createdAt: true, assigneeId: true, article: { select: { slug: true } } },
    }),
    db.article.findMany({ where: { feedback: { some: {} } }, select: { slug: true }, orderBy: { slug: "asc" }, take: 200 }),
  ]);
  return { ok: true as const, rows, total, page, pages: Math.max(1, Math.ceil(total / REPORT_PAGE_SIZE)), articleSlugs: articles.map((a) => a.slug) };
}

export async function assignableUsers() {
  return db.user.findMany({ where: { adminRole: { not: null }, deletedAt: null }, select: { id: true, name: true, email: true, adminRole: true }, orderBy: { name: "asc" } });
}

export async function getReport(actor: CmsActor, id: string) {
  const denied = guard(actor);
  if (denied) return denied;
  const r = await db.feedback.findUnique({
    where: { id },
    include: { article: { select: { id: true, slug: true, translations: { where: { lang: "ml" }, select: { title: true } } } }, user: { select: { name: true } } },
  });
  if (!r) return fail("NOT_FOUND", "Report not found.");
  const [timeline, users] = await Promise.all([
    db.auditLog.findMany({ where: { entity: "feedback", entityId: id }, orderBy: { createdAt: "desc" }, take: 100, include: { actor: { select: { name: true, email: true } } } }),
    assignableUsers(),
  ]);
  return { ok: true as const, report: r, timeline, users, nextStatuses: REPORT_TRANSITIONS[r.status] };
}

async function load(id: string) {
  return db.feedback.findUnique({ where: { id }, select: { id: true, status: true, assigneeId: true } });
}

export async function assignReport(actor: CmsActor, input: { id: string; assigneeId: string | null }): Promise<CmsResult<{ status: FeedbackStatus }>> {
  const denied = guard(actor);
  if (denied) return denied;
  const p = z.object({ id: idSchema, assigneeId: idSchema.nullable() }).safeParse(input);
  if (!p.success) return fail("VALIDATION", "Invalid request.");
  const r = await load(p.data.id);
  if (!r) return fail("NOT_FOUND", "Report not found.");
  let status = r.status;
  if (p.data.assigneeId) {
    const u = await db.user.findFirst({ where: { id: p.data.assigneeId, adminRole: { not: null }, deletedAt: null }, select: { id: true } });
    if (!u) return fail("INVALID_ASSIGNEE", "Only a user with a CMS role can be assigned.");
    if (status === "NEW") status = "ASSIGNED";
  } else if (status === "ASSIGNED") status = "NEW"; // nobody left to work on it
  else if (status === "IN_PROGRESS") return fail("ASSIGNEE_REQUIRED", "Move the report out of In progress before removing its assignee.");
  await db.feedback.update({ where: { id: r.id }, data: { assigneeId: p.data.assigneeId, status } });
  await db.auditLog.create({ data: { actorId: actor.id, action: "report.assign", entity: "feedback", entityId: r.id, detail: { from: r.assigneeId, to: p.data.assigneeId, status } } });
  return { ok: true, status };
}

export async function setReportStatus(actor: CmsActor, input: { id: string; to: string; note?: string }): Promise<CmsResult<{ status: FeedbackStatus }>> {
  const denied = guard(actor);
  if (denied) return denied;
  const p = z.object({ id: idSchema, to: z.enum(["NEW", "ASSIGNED", "IN_PROGRESS", "FIXED", "CLOSED"]), note: noteSchema.optional() }).safeParse(input);
  if (!p.success) return fail("VALIDATION", p.error.issues[0]?.message ?? "Invalid request.");
  const r = await load(p.data.id);
  if (!r) return fail("NOT_FOUND", "Report not found.");
  if (!REPORT_TRANSITIONS[r.status].includes(p.data.to)) return fail("INVALID_TRANSITION", `Cannot move a report from ${r.status} to ${p.data.to}.`);
  if (NEEDS_ASSIGNEE.includes(p.data.to) && !r.assigneeId) return fail("ASSIGNEE_REQUIRED", "Assign the report to someone first.");
  await db.feedback.update({ where: { id: r.id }, data: { status: p.data.to } });
  await db.auditLog.create({ data: { actorId: actor.id, action: "report.status", entity: "feedback", entityId: r.id, detail: { from: r.status, to: p.data.to, ...(p.data.note ? { note: p.data.note } : {}) } } });
  return { ok: true, status: p.data.to };
}

export async function addReportNote(actor: CmsActor, input: { id: string; note: string }): Promise<CmsResult> {
  const denied = guard(actor);
  if (denied) return denied;
  const p = z.object({ id: idSchema, note: noteSchema }).safeParse(input);
  if (!p.success) return fail("VALIDATION", p.error.issues[0]?.message ?? "Invalid request.");
  if (!(await load(p.data.id))) return fail("NOT_FOUND", "Report not found.");
  await db.auditLog.create({ data: { actorId: actor.id, action: "report.note", entity: "feedback", entityId: p.data.id, detail: { note: p.data.note } } });
  return { ok: true };
}
