import { Prisma, PrismaClient } from "@prisma/client";
import { changesContent, dropSharedContent } from "@/lib/content/content-tag";

// MongoDB-backed Prisma client. Four behaviours of Prisma's MongoDB connector differ from PostgreSQL; this module restores the
// PostgreSQL semantics the app was written (and tested) against, for every model, in one place:
//
// 1. Unset optional fields. On PostgreSQL an omitted optional column is NULL. On MongoDB Prisma leaves the field out of the
//    document, and `where: { deletedAt: null }` then does NOT match it (nor does `not: null` exclude it). Every create path
//    (create, createMany, upsert, nested create/createMany/upsert/connectOrCreate) therefore writes an explicit null for each
//    optional scalar the caller left out, and [] for an omitted scalar list. Migrated documents are stored the same way.
// 2. Text filters. `contains` / `startsWith` / `endsWith` become MongoDB regular expressions WITHOUT escaping, so input such
//    as "+91..." or "(" would fail or act as a pattern. Values inside every `where` are escaped to match literally, as LIKE did.
// 3. Range filters. MongoDB orders null below every value, so `scheduledAt: { lte: now }` would match articles with NO schedule.
//    SQL never matches NULL in a comparison: every `lt` / `lte` filter is given `not: null` to keep that rule.
// 4. Write conflicts. PostgreSQL makes a second concurrent writer WAIT for the row lock, then re-evaluates its conditional
//    `updateMany` (count 0 -> a clean "someone else won" result). MongoDB aborts that transaction at once with a write conflict
//    (P2034). Interactive `$transaction`s are therefore re-run (up to 5 times, short jittered backoff) on P2034, so the loser
//    re-reads the new state and returns the same clean result it did on PostgreSQL.
//
// Query extensions do not change argument or result types, so the client is still typed as a plain PrismaClient.

type DmmfModel = (typeof Prisma.dmmf.datamodel.models)[number];
const MODELS = new Map<string, DmmfModel>(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));
const modelOf = (name: string) => MODELS.get(name.charAt(0).toUpperCase() + name.slice(1)) ?? MODELS.get(name);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v) && !(v instanceof Date) && !Buffer.isBuffer(v);
const each = (v: unknown, fn: (o: Obj) => void) => (Array.isArray(v) ? v.forEach((x) => isObj(x) && fn(x)) : isObj(v) && fn(v));

/** Fills omitted optional scalars of a create payload with null, omitted lists with [], recursing into nested writes. */
function fillCreate(model: DmmfModel, data: Obj, parentRelation?: string): void {
  const fks = new Set(model.fields.flatMap((r) => (r.kind === "object" ? ((r.relationFromFields ?? []) as string[]) : [])));
  // "Checked" inputs (a relation written as an object, e.g. `era: { connect }`) may not carry raw foreign keys, and a nested
  // create never carries the key back to its parent: Prisma sets those. Foreign keys are only filled in plain ("unchecked") inputs.
  const checked = model.fields.some((r) => r.kind === "object" && r.name in data && (r.relationFromFields ?? []).length > 0);
  const parentFks = new Set(model.fields.filter((r) => r.kind === "object" && r.relationName === parentRelation).flatMap((r) => (r.relationFromFields ?? []) as string[]));
  for (const f of model.fields) {
    if (f.kind === "object") {
      if (f.name in data) nestedWrites(MODELS.get(f.type), data[f.name], f.relationName);
      continue;
    }
    if (f.name in data || f.isId || f.hasDefaultValue || f.isUpdatedAt) continue;
    if (fks.has(f.name) && (checked || parentFks.has(f.name))) continue;
    if (f.isList) data[f.name] = [];
    else if (!f.isRequired) data[f.name] = null;
  }
}

/** Walks the nested-write operations of a relation field value and fills every create payload it contains. */
function nestedWrites(related: DmmfModel | undefined, ops: unknown, relation?: string): void {
  if (!related || !isObj(ops)) return;
  each(ops.create, (d) => fillCreate(related, d, relation));
  if (isObj(ops.createMany)) each(ops.createMany.data, (d) => fillCreate(related, d, relation));
  each(ops.connectOrCreate, (c) => isObj(c.create) && fillCreate(related, c.create, relation));
  each(ops.upsert, (u) => {
    if (isObj(u.create)) fillCreate(related, u.create, relation);
    if (isObj(u.update)) fillUpdate(related, u.update);
  });
  each(ops.update, (u) => fillUpdate(related, isObj(u.data) ? u.data : u));
  each(ops.updateMany, (u) => isObj(u.data) && fillUpdate(related, u.data));
}

/** Update payloads may contain nested creates on relation fields. */
function fillUpdate(model: DmmfModel, data: Obj): void {
  for (const f of model.fields) if (f.kind === "object" && f.name in data) nestedWrites(MODELS.get(f.type), data[f.name], f.relationName);
}

const REGEX_META = /[.*+?^${}()|[\]\\]/g;
const TEXT_OPS = new Set(["contains", "startsWith", "endsWith"]);
/** Escapes text-filter values anywhere inside `where` trees, including relation filters and nested include/select wheres (2 above). */
function escapeText(v: unknown, inWhere = false): void {
  if (Array.isArray(v)) return v.forEach((x) => escapeText(x, inWhere));
  if (!isObj(v)) return;
  for (const [k, x] of Object.entries(v)) {
    if (inWhere && TEXT_OPS.has(k) && typeof x === "string") v[k] = x.replace(REGEX_META, "\\$&");
    else escapeText(x, inWhere || k === "where");
  }
}

const REL_OPS = ["some", "every", "none", "is", "isNot"];
/** Adds `not: null` to lt/lte filters on NULLABLE scalar fields of `model` (3 above), following relation filters to their models. */
function nullSafeRanges(model: DmmfModel | undefined, where: unknown): void {
  if (!model) return;
  if (Array.isArray(where)) return where.forEach((w) => nullSafeRanges(model, w));
  if (!isObj(where)) return;
  for (const [k, v] of Object.entries(where)) {
    if (k === "AND" || k === "OR") { nullSafeRanges(model, v); continue; }
    if (k === "NOT") continue; // NOT (x < n) already excludes null on MongoDB (null < n is true), exactly as in SQL
    const f = model.fields.find((x) => x.name === k);
    if (!f || !isObj(v)) continue;
    if (f.kind === "object") {
      const rel = MODELS.get(f.type);
      const ops = REL_OPS.filter((o) => o in v);
      if (ops.length) ops.forEach((o) => nullSafeRanges(rel, v[o]));
      else nullSafeRanges(rel, v); // to-one shorthand: `era: { slug: ... }`
    } else if (!f.isRequired && !f.isList && ("lt" in v || "lte" in v) && !("not" in v)) {
      v.not = null;
    }
  }
}

/** Applies nullSafeRanges to the top-level where and to the wheres of nested include / select / _count relation reads. */
function nullSafeReads(model: DmmfModel | undefined, args: Obj): void {
  if (!model) return;
  if ("where" in args) nullSafeRanges(model, args.where);
  for (const key of ["include", "select"]) {
    const sel = args[key];
    if (!isObj(sel)) continue;
    for (const [name, v] of Object.entries(sel)) {
      if (name === "_count" && isObj(v) && isObj(v.select)) {
        for (const [rel, c] of Object.entries(v.select)) {
          const f = model.fields.find((x) => x.name === rel);
          if (f && isObj(c)) nullSafeReads(MODELS.get(f.type), c);
        }
        continue;
      }
      const f = model.fields.find((x) => x.name === name);
      if (f?.kind === "object" && isObj(v)) nullSafeReads(MODELS.get(f.type), v);
    }
  }
}

const isWriteConflict = (e: unknown) => (e as { code?: string } | null)?.code === "P2034";
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** `$transaction(fn)` that re-runs `fn` on a write conflict (4 above). The array form is passed through unchanged. */
function retryingTransactions(client: PrismaClient): PrismaClient {
  const tx = client.$transaction.bind(client) as (arg: unknown, opts?: unknown) => Promise<unknown>;
  const $transaction = async (arg: unknown, opts?: unknown) => {
    if (typeof arg !== "function") return tx(arg, opts);
    for (let attempt = 1; ; attempt++) {
      try {
        return await tx(arg, opts);
      } catch (e) {
        if (!isWriteConflict(e) || attempt >= 5) throw e;
        await pause(attempt * 15 + Math.floor(Math.random() * 25));
      }
    }
  };
  return new Proxy(client, { get: (t, p, r) => (p === "$transaction" ? $transaction : Reflect.get(t, p, r)) });
}

function makeClient(): PrismaClient {
  const base = new PrismaClient();
  const extended = base.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const m = modelOf(model);
          const a = args as Obj | undefined;
          if (m && isObj(a)) {
            if (operation === "create" && isObj(a.data)) fillCreate(m, a.data);
            else if (operation === "createMany") {
              if (Array.isArray(a.data) && a.data.length === 0) return { count: 0 }; // MongoDB rejects an empty insertMany; SQL inserted 0 rows
              each(a.data, (d) => fillCreate(m, d));
            }
            else if (operation === "upsert") {
              if (isObj(a.create)) fillCreate(m, a.create);
              if (isObj(a.update)) fillUpdate(m, a.update);
            } else if (operation === "update" && isObj(a.data)) fillUpdate(m, a.data);
            escapeText(a);
            nullSafeReads(m, a);
          }
          if (!changesContent(model, operation)) return query(args);
          const result = await query(args);
          dropSharedContent(); // the public pages keep content between requests (src/lib/content/shared-cache.ts)
          return result;
        },
      },
    },
  }) as unknown as PrismaClient;
  return retryingTransactions(extended);
}

const g = globalThis as unknown as { prisma?: PrismaClient };
export const db = g.prisma ?? makeClient();
if (process.env.NODE_ENV !== "production") g.prisma = db;
