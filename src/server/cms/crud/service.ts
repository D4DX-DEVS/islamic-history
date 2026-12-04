// Generic entity CRUD (FR-82/84/97/98/100). No Next imports: callable from tests and thin server actions.
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { cmsFail, writeAudit, type CmsActor, type CmsFail, type CmsOk } from "../guard";
import { getEntityDef } from "./entities";
import type { EntityDef, FieldErrors, Opt } from "./types";
import { delegate, type Client } from "./delegate";
import { HOOKS } from "./hooks";
import { parseInput } from "./schema";
import { SLUG_RE, slugFromCandidates } from "./slug";
import { toFormValue, type FormValues } from "./values";

export const PAGE_SIZE = 20;
export type Blocked = { label: string; count: number }[];
export type CrudFail = CmsFail & { fieldErrors?: FieldErrors; blocked?: Blocked };
export type CrudResult<T = object> = CmsOk<T> | CrudFail;
const fail = (code: string, error: string, extra: { fieldErrors?: FieldErrors; blocked?: Blocked } = {}): CrudFail => ({ ...cmsFail(code, error), ...extra });

type Gate = { def: EntityDef } | { err: CrudFail };
function gate(actor: CmsActor, key: string, write: boolean): Gate {
  const def = getEntityDef(key);
  if (!def) return { err: fail("NOT_FOUND", "Unknown entity.") };
  const need = write ? def.cap : def.viewCap;
  if (need && !can(actor.role, need)) return { err: fail("FORBIDDEN", "You do not have permission to do that.") };
  return { def };
}

const columnFields = (def: EntityDef) => def.fields.filter((f) => !f.virtual);
const isUnique = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const isFk = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003";

// ───────────── list ─────────────
export type ListQuery = { q?: string; page?: number; sort?: string; dir?: string; filters?: Record<string, string | undefined> };
export type ListRow = { id: string; cells: Record<string, unknown> };

function buildWhere(def: EntityDef, query: ListQuery): Record<string, unknown> {
  const and: object[] = [];
  const q = query.q?.trim().slice(0, 100);
  if (q) {
    const or = def.search.map((name) => {
      const f = def.fields.find((x) => x.name === name);
      return f?.type === "tags" ? { [name]: { has: q } } : { [name]: { contains: q, mode: "insensitive" } };
    });
    and.push({ OR: or });
  }
  for (const name of def.filters ?? []) {
    const v = query.filters?.[name];
    const f = def.fields.find((x) => x.name === name);
    if (!v || !f) continue;
    if (f.type === "boolean") and.push({ [name]: v === "true" });
    else if (f.type === "enum") { if (f.options?.some((o) => o.value === v)) and.push({ [name]: v }); }
    else and.push({ [name]: v.slice(0, 64) });
  }
  return and.length ? { AND: and } : {};
}

export async function listEntities(actor: CmsActor, key: string, query: ListQuery = {}): Promise<CrudResult<{ rows: ListRow[]; total: number; page: number; pages: number }>> {
  const g = gate(actor, key, false);
  if ("err" in g) return g.err;
  const def = g.def;
  const sortCol = def.columns.find((c) => c.sortable && c.name === query.sort);
  const dir = query.dir === "desc" ? "desc" : query.dir === "asc" ? "asc" : def.sort.dir;
  const orderBy = [{ [sortCol?.name ?? def.sort.field]: sortCol ? dir : def.sort.dir }, { id: "asc" }];
  const include = Object.fromEntries(def.columns.filter((c) => c.rel).map((c) => { const [r, f] = c.rel!.split("."); return [r, { select: { [f]: true } }]; }));
  const where = buildWhere(def, query);
  const d = delegate(db, def.model);
  const total = await d.count({ where });
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(query.page ?? 1) || 1), pages);
  const rows = await d.findMany({ where, orderBy, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, ...(Object.keys(include).length ? { include } : {}) });
  return {
    ok: true, total, page, pages,
    rows: rows.map((r) => ({
      id: r.id as string,
      cells: Object.fromEntries(def.columns.map((c) => [c.name, c.rel ? (r[c.rel.split(".")[0]] as Record<string, unknown> | null)?.[c.rel.split(".")[1]] ?? null : r[c.name]])),
    })),
  };
}

/** Options for select / multiselect / filter inputs (one query per source model). */
export async function loadOptions(actor: CmsActor, key: string): Promise<CrudResult<{ options: Record<string, Opt[]> }>> {
  const g = gate(actor, key, false);
  if ("err" in g) return g.err;
  const cache = new Map<string, Opt[]>();
  const options: Record<string, Opt[]> = {};
  for (const f of g.def.fields) {
    if (!f.source) continue;
    const ck = `${f.source.model}.${f.source.label}`;
    if (!cache.has(ck)) {
      const rows = await delegate(db, f.source.model).findMany({ select: { id: true, [f.source.label]: true }, orderBy: { [f.source.label]: "asc" }, take: 1000 });
      cache.set(ck, rows.map((r) => ({ value: r.id as string, label: String(r[f.source!.label] ?? r.id) })));
    }
    options[f.name] = cache.get(ck)!;
  }
  return { ok: true, options };
}

// ───────────── read one ─────────────
export async function getEntity(actor: CmsActor, key: string, id: string): Promise<CrudResult<{ id: string; label: string; values: FormValues; meta: Record<string, string | null> }>> {
  const g = gate(actor, key, false);
  if ("err" in g) return g.err;
  const def = g.def;
  const row = await delegate(db, def.model).findUnique({ where: { id } });
  if (!row) return fail("NOT_FOUND", `${def.label} not found.`);
  const values: FormValues = {};
  for (const f of columnFields(def)) values[f.name] = toFormValue(f, row[f.name]);
  for (const f of def.fields) {
    if (f.join) {
      const rows = await delegate(db, f.join.model).findMany({ where: { [f.join.ownKey]: id }, ...(f.join.orderKey ? { orderBy: { [f.join.orderKey]: "asc" } } : {}) });
      values[f.name] = rows.map((r) => r[f.join!.otherKey] as string);
    }
  }
  Object.assign(values, await HOOKS[def.model]?.load?.(db, id));
  const meta: Record<string, string | null> = def.model === "notification" ? { sentAt: row.sentAt ? (row.sentAt as Date).toISOString() : null } : {};
  return { ok: true, id, label: String(row[def.labelField] ?? row.titleMl ?? id), values, meta };
}

// ───────────── write helpers ─────────────
function prepare(def: EntityDef, input: unknown, id: string | null): { data: Record<string, unknown> } | { err: CrudFail } {
  const parsed = parseInput(def.fields, input);
  const errors: FieldErrors = parsed.ok ? {} : { ...parsed.fieldErrors };
  if (parsed.ok) {
    // Cross-field rules only run once every field is individually valid.
    for (const [k, m] of Object.entries({ ...def.validate?.(parsed.data), ...HOOKS[def.model]?.check?.(id, parsed.data) })) if (m) errors[k] = m;
    for (const f of def.fields) {
      if (f.excludeSelf && id && (parsed.data[f.name] as string[]).includes(id)) errors[f.name] = "A person cannot be linked to themselves";
    }
  }
  if (Object.keys(errors).length) return { err: fail("VALIDATION", "Please fix the highlighted fields.", { fieldErrors: errors }) };
  return { data: (parsed as { data: Record<string, unknown> }).data };
}

async function writeJoins(c: Client, def: EntityDef, id: string, data: Record<string, unknown>) {
  for (const f of def.fields) {
    if (!f.join) continue;
    const ids = (data[f.name] as string[]) ?? [];
    const j = delegate(c, f.join.model);
    await j.deleteMany({ where: { [f.join.ownKey]: id } });
    if (ids.length) await j.createMany({ data: ids.map((o, i) => ({ [f.join!.ownKey]: id, [f.join!.otherKey]: o, ...(f.join!.orderKey ? { [f.join!.orderKey]: i } : {}) })) });
  }
  await HOOKS[def.model]?.save?.(c, id, data);
}

function columnData(def: EntityDef, data: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(columnFields(def).filter((f) => f.type !== "slug").map((f) => [f.name, data[f.name]]));
}

async function slugExists(def: EntityDef, slug: string, exceptId: string | null) {
  return (await delegate(db, def.model).count({ where: { slug, ...(exceptId ? { NOT: { id: exceptId } } : {}) } })) > 0;
}

const dbErr = (e: unknown): CrudFail => isFk(e) ? fail("VALIDATION", "A linked item no longer exists. Reload the page and try again.") : fail("SERVER", "Something went wrong. Please try again.");

// ───────────── create ─────────────
export async function createEntity(actor: CmsActor, key: string, input: unknown): Promise<CrudResult<{ id: string; slug?: string }>> {
  const g = gate(actor, key, true);
  if ("err" in g) return g.err;
  const def = g.def;
  const p = prepare(def, input, null);
  if ("err" in p) return p.err;
  const data = p.data;
  const explicit = typeof data.slug === "string" ? data.slug : null;
  let slug: string | undefined;
  if (def.hasSlug) {
    if (explicit) {
      if (await slugExists(def, explicit, null)) return fail("VALIDATION", "Please fix the highlighted fields.", { fieldErrors: { slug: "This slug is already in use" } });
      slug = explicit;
    } else {
      const from = def.fields.find((f) => f.type === "slug")?.from ?? [];
      const base = slugFromCandidates(from.map((n) => data[n] as string | null), def.key);
      slug = base;
      for (let n = 2; await slugExists(def, slug, null) && n < 200; n++) slug = `${base}-${n}`;
    }
  }
  try {
    const id = await db.$transaction(async (tx) => {
      const row = await delegate(tx, def.model).create({ data: { ...columnData(def, data), ...(slug ? { slug } : {}), ...HOOKS[def.model]?.createData?.(actor.id) } });
      await writeJoins(tx, def, row.id, data);
      return row.id as string;
    });
    await writeAudit(actor, `${def.audit}.create`, def.model, id, { label: String(data[def.labelField] ?? data.titleMl ?? ""), ...(slug ? { slug } : {}) });
    return { ok: true, id, slug };
  } catch (e) {
    if (isUnique(e)) return fail("VALIDATION", "Please fix the highlighted fields.", { fieldErrors: { slug: "This slug is already in use" } });
    console.error("crud create failed", e);
    return dbErr(e);
  }
}

// ───────────── update ─────────────
export async function updateEntity(actor: CmsActor, key: string, id: string, input: unknown): Promise<CrudResult<{ id: string }>> {
  const g = gate(actor, key, true);
  if ("err" in g) return g.err;
  const def = g.def;
  const existing = await delegate(db, def.model).findUnique({ where: { id } });
  if (!existing) return fail("NOT_FOUND", `${def.label} not found.`);
  const p = prepare(def, input, id);
  if ("err" in p) return p.err;
  const data = p.data;
  let slug: string | undefined;
  if (def.hasSlug && typeof data.slug === "string" && data.slug !== existing.slug) {
    if (!SLUG_RE.test(data.slug) || (await slugExists(def, data.slug, id))) return fail("VALIDATION", "Please fix the highlighted fields.", { fieldErrors: { slug: "This slug is already in use" } });
    slug = data.slug; // an empty slug field keeps the current one: public URLs must not change by accident
  }
  const cols = columnData(def, data);
  const changed = Object.keys(cols).filter((k) => JSON.stringify(cols[k] ?? null) !== JSON.stringify(existing[k] ?? null));
  if (slug) changed.push("slug");
  try {
    await db.$transaction(async (tx) => {
      await delegate(tx, def.model).update({ where: { id }, data: { ...cols, ...(slug ? { slug } : {}) } });
      await writeJoins(tx, def, id, data);
    });
    await writeAudit(actor, `${def.audit}.update`, def.model, id, { changed, label: String(data[def.labelField] ?? data.titleMl ?? "") });
    return { ok: true, id };
  } catch (e) {
    if (isUnique(e)) return fail("VALIDATION", "Please fix the highlighted fields.", { fieldErrors: { slug: "This slug is already in use" } });
    console.error("crud update failed", e);
    return dbErr(e);
  }
}

// ───────────── delete ─────────────
export async function referencedBy(def: EntityDef, id: string): Promise<Blocked> {
  const out: Blocked = [];
  for (const b of def.blockers) {
    const count = await delegate(db, b.model).count({ where: b.where(id) });
    if (count > 0) out.push({ label: b.label, count });
  }
  return out;
}

export async function deleteEntity(actor: CmsActor, key: string, id: string): Promise<CrudResult<{ id: string }>> {
  const g = gate(actor, key, true);
  if ("err" in g) return g.err;
  const def = g.def;
  const existing = await delegate(db, def.model).findUnique({ where: { id } });
  if (!existing) return fail("NOT_FOUND", `${def.label} not found.`);
  const blocked = await referencedBy(def, id);
  if (blocked.length) {
    const what = blocked.map((b) => `${b.count} ${b.label}`).join(", ");
    const hint = def.fields.some((f) => f.name === "published") ? " Unpublish it instead, or remove those links first." : " Remove those links first.";
    return fail("REFERENCED", `Cannot delete: it is still used by ${what}.${hint}`, { blocked });
  }
  try {
    await delegate(db, def.model).delete({ where: { id } }); // only owned rows (join tables, own timeline item) cascade
  } catch (e) {
    if (isFk(e)) return fail("REFERENCED", "Cannot delete: other records still reference it.");
    console.error("crud delete failed", e);
    return fail("SERVER", "Something went wrong. Please try again.");
  }
  await writeAudit(actor, `${def.audit}.delete`, def.model, id, { label: String(existing[def.labelField] ?? existing.titleMl ?? existing.slug ?? "") });
  return { ok: true, id };
}

