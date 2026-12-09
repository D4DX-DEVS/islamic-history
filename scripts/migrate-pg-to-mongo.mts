// One-way copy of every PostgreSQL table into MongoDB, then a full verification. PostgreSQL is only READ (one read-only snapshot).
//
//   npx tsx scripts/migrate-pg-to-mongo.mts            refuses to run if any target collection already holds data
//   npx tsx scripts/migrate-pg-to-mongo.mts --reset    empties the app's collections in the target database first
//
// Mapping (driven by the generated Prisma MongoDB client, so it always matches prisma/schema.prisma):
//  - one collection per model, same name; column -> field with the same name; `id` -> `_id` (the existing cuid is kept, so every
//    reference, URL, audit-log entityId and offline-sync key stays valid);
//  - tables that had a composite primary key (join tables) and VerificationToken get a new string `_id`; their old key becomes
//    a unique index (scripts/mongo/indexes.mts);
//  - timestamps (stored as UTC `timestamp(3)`) -> BSON Date; Json/Json[] -> native documents; Int -> int32; Float -> double;
//    enums -> strings; NULL -> explicit null (as Prisma writes it).
// Verification: per-collection document count == table row count, and EVERY document is re-read and compared field by field.
// Reads DATABASE_URL (source) and MONGODB_URI (target) from the environment / .env.
import { randomBytes } from "node:crypto";
import pg from "pg";
import { Double, Int32, MongoClient, type Document } from "mongodb";
import { Prisma } from "@prisma/client";
import { loadDotEnv } from "./mongo/env.mts";
import { ensureIndexes } from "./mongo/indexes.mts";

loadDotEnv();
const RESET = process.argv.includes("--reset");
const BATCH = 1000;
const { DATABASE_URL, MONGODB_URI } = process.env;
if (!DATABASE_URL) throw new Error("DATABASE_URL (source PostgreSQL) is not set");
if (!MONGODB_URI) throw new Error("MONGODB_URI (target MongoDB) is not set");

// Prisma stores DateTime as `timestamp(3) without time zone` holding UTC. node-postgres would parse it as LOCAL time: force UTC.
pg.types.setTypeParser(1114, (s: string) => new Date(`${s.replace(" ", "T")}Z`));
pg.types.setTypeParser(1115, (s: string) => parseArray(s).map((x) => new Date(`${x.replace(" ", "T")}Z`)));

type Model = (typeof Prisma.dmmf.datamodel.models)[number];
type Field = Model["fields"][number];
const models = Prisma.dmmf.datamodel.models;
const newId = () => `m${randomBytes(12).toString("hex")}`; // 25 chars, cuid-like; only used where the source row had no single id

function convert(f: Field, v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (f.isList) return (v as unknown[]).map((x) => convert({ ...f, isList: false }, x));
  switch (f.type) {
    case "Int": return new Int32(Number(v));
    case "Float": return new Double(Number(v));
    case "DateTime": return v instanceof Date ? v : new Date(String(v));
    case "Json": return v; // node-postgres already parsed json/jsonb
    default: return v; // String, Boolean, enums
  }
}

function toDoc(m: Model, row: Record<string, unknown>): Document {
  const doc: Document = {};
  const idField = m.fields.find((f) => f.isId);
  if (!idField || !(idField.name in row)) doc._id = newId();
  for (const f of m.fields) {
    if (f.kind === "object") continue;
    if (!(f.name in row)) {
      if (f.isId) continue;
      throw new Error(`${m.name}.${f.name}: column missing in PostgreSQL`);
    }
    doc[f.isId ? "_id" : (f.dbName ?? f.name)] = convert(f, row[f.name]);
  }
  return doc;
}

// Comparable form of a value: Dates -> ISO, numbers -> number, BSON wrappers unwrapped, object keys sorted.
function norm(v: unknown): unknown {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v.toISOString();
  if (v instanceof Int32 || v instanceof Double) return v.valueOf();
  if (Array.isArray(v)) return v.map(norm);
  if (typeof v === "object") return Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])]));
  return v;
}

const pgc = new pg.Client({ connectionString: DATABASE_URL });
await pgc.connect();
await pgc.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
const mongo = await MongoClient.connect(MONGODB_URI);
const db = mongo.db();
const report: { model: string; postgres: number; mongo: number; verified: number; ok: boolean }[] = [];
let failed = false;

try {
  const { rows: tables } = await pgc.query<{ t: string }>("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'");
  const tableSet = new Set(tables.map((r) => r.t));
  const missing = models.filter((m) => !tableSet.has(m.dbName ?? m.name)).map((m) => m.name);
  if (missing.length) throw new Error(`No PostgreSQL table for: ${missing.join(", ")}`);
  const extra = [...tableSet].filter((t) => t !== "_prisma_migrations" && !models.some((m) => (m.dbName ?? m.name) === t));
  if (extra.length) throw new Error(`PostgreSQL tables with no MongoDB model (would be lost): ${extra.join(", ")}`);

  const nonEmpty: string[] = [];
  for (const m of models) if ((await db.collection(m.name).estimatedDocumentCount()) > 0) nonEmpty.push(m.name);
  if (nonEmpty.length && !RESET) throw new Error(`Target already has data in ${nonEmpty.join(", ")}. Re-run with --reset to empty these collections first.`);
  if (RESET) for (const m of models) await db.collection(m.name).deleteMany({});

  await ensureIndexes(db); // unique indexes in place BEFORE the copy, so any duplicate is caught as an error

  for (const m of models) {
    const table = m.dbName ?? m.name;
    const { rows } = await pgc.query(`SELECT * FROM "${table}"`);
    const docs = rows.map((r) => toDoc(m, r));
    for (let i = 0; i < docs.length; i += BATCH) await db.collection(m.name).insertMany(docs.slice(i, i + BATCH), { ordered: true });

    // Verify: count, then every document re-read and compared with its source row.
    const count = await db.collection(m.name).countDocuments();
    const idField = m.fields.find((f) => f.isId && f.name in (rows[0] ?? { [f.name]: 1 }));
    let verified = 0;
    const stored = await db.collection(m.name).find({}).toArray();
    const keyOf = (d: Document) => (idField ? String(d._id) : JSON.stringify(m.fields.filter((f) => f.kind !== "object" && !f.isId).map((f) => norm(d[f.dbName ?? f.name]))));
    const byKey = new Map(stored.map((d) => [keyOf(d), d]));
    for (const d of docs) {
      const s = byKey.get(keyOf(d));
      if (s && JSON.stringify(norm({ ...s, _id: idField ? s._id : null })) === JSON.stringify(norm({ ...d, _id: idField ? d._id : null }))) verified++;
    }
    const ok = count === rows.length && verified === rows.length;
    if (!ok) failed = true;
    report.push({ model: m.name, postgres: rows.length, mongo: count, verified, ok });
  }
} finally {
  await pgc.query("ROLLBACK").catch(() => undefined);
  await pgc.end();
  await mongo.close();
}

const w = Math.max(...report.map((r) => r.model.length));
console.log(`${"collection".padEnd(w)}  postgres  mongodb  verified`);
for (const r of report) console.log(`${r.model.padEnd(w)}  ${String(r.postgres).padStart(8)}  ${String(r.mongo).padStart(7)}  ${String(r.verified).padStart(8)}${r.ok ? "" : "  MISMATCH"}`);
const tot = (k: "postgres" | "mongo" | "verified") => report.reduce((a, r) => a + r[k], 0);
console.log(`${"TOTAL".padEnd(w)}  ${String(tot("postgres")).padStart(8)}  ${String(tot("mongo")).padStart(7)}  ${String(tot("verified")).padStart(8)}`);
if (failed) {
  console.error("Migration verification FAILED (see MISMATCH rows). PostgreSQL is unchanged.");
  process.exit(1);
}
console.log(`OK: ${report.length} collections, every document verified. PostgreSQL was only read.`);

// Postgres array literal `{a,"b c"}` -> string[] (only needed for timestamp[] columns, which this schema does not use today).
function parseArray(s: string): string[] {
  return s.slice(1, -1).split(",").filter(Boolean).map((x) => x.replace(/^"|"$/g, ""));
}
