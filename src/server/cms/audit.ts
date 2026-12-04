import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import type { CmsActor, CmsResult } from "./guard";

// Audit log viewer + CSV export (FR-100). Read-only.
export const AUDIT_PAGE_SIZE = 20;
export const AUDIT_EXPORT_MAX = 5000;

export type AuditFilters = { actor?: string; action?: string; entity?: string; from?: string; to?: string; page?: number };

const parseDay = (s: string | undefined, endOfDay: boolean): Date | null => {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(d.getTime()) ? null : d;
};

export function auditWhere(f: AuditFilters): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};
  if (f.actor) where.actorId = f.actor.slice(0, 64);
  const action = f.action?.trim().slice(0, 80);
  if (action) where.action = { startsWith: action };
  const entity = f.entity?.trim().slice(0, 80);
  if (entity) where.entity = entity;
  const from = parseDay(f.from, false);
  const to = parseDay(f.to, true);
  if (from || to) where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
  return where;
}

const forbidden = (): CmsResult<never> => ({ ok: false, code: "FORBIDDEN", error: "You cannot view the audit log." });

export async function listAudit(actor: CmsActor, f: AuditFilters) {
  if (!can(actor.role, "audit.view")) return forbidden();
  const where = auditWhere(f);
  const page = Math.max(1, Math.floor(f.page ?? 1));
  const [total, rows, entities, actors] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * AUDIT_PAGE_SIZE, take: AUDIT_PAGE_SIZE, include: { actor: { select: { name: true, email: true } } } }),
    db.auditLog.groupBy({ by: ["entity"], orderBy: { entity: "asc" } }),
    db.user.findMany({ where: { adminRole: { not: null } }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
  ]);
  return { ok: true as const, rows, total, page, pages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)), entities: entities.map((e) => e.entity), actors };
}

/** Neutralise spreadsheet formula injection and quote per RFC 4180. */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : typeof v === "string" ? v : JSON.stringify(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportAuditCsv(actor: CmsActor, f: AuditFilters): Promise<CmsResult<{ csv: string; rows: number }>> {
  if (!can(actor.role, "audit.view")) return forbidden();
  const rows = await db.auditLog.findMany({ where: auditWhere(f), orderBy: { createdAt: "desc" }, take: AUDIT_EXPORT_MAX, include: { actor: { select: { name: true, email: true } } } });
  const lines = [["time", "actor", "action", "entity", "entityId", "detail"].join(",")];
  for (const r of rows) {
    lines.push([r.createdAt, r.actor ? r.actor.name || r.actor.email : "", r.action, r.entity, r.entityId, r.detail].map(csvCell).join(","));
  }
  await db.auditLog.create({ data: { actorId: actor.id, action: "audit.export", entity: "audit", detail: { rows: rows.length, filters: { ...f, page: undefined } as Prisma.InputJsonValue } } });
  return { ok: true, csv: lines.join("\r\n") + "\r\n", rows: rows.length };
}
