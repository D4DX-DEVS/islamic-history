// MongoDB index definitions derived from prisma/schema.prisma (single source of truth), plus one index per foreign-key field.
//
// Why not `prisma db push`: Prisma would create plain unique indexes, but MongoDB (unlike PostgreSQL) treats null as a value
// in a unique index. Optional unique fields (User.email, User.phone) and compound uniques with optional parts
// (Bookmark userId+articleId, ...) would then allow only ONE null. Here such indexes get a partialFilterExpression that only
// indexes documents where every optional part is a real value, which is exactly PostgreSQL's "NULLs are distinct" rule.
import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import type { Db, IndexDescription } from "mongodb";

type Field = (typeof Prisma.dmmf.datamodel.models)[number]["fields"][number];
export type IndexSpec = { collection: string; name: string; keys: string[]; unique: boolean; partialOn: { field: string; type: string }[] };

const BSON_TYPE: Record<string, string> = { String: "string", Int: "int", Float: "double", Boolean: "bool", DateTime: "date" };
const col = (f: Field) => (f.isId ? "_id" : (f.dbName ?? f.name));

/** Every index the app needs, computed from the schema text (for @@index/@@unique/@unique) and the generated DMMF (for field types). */
export function indexSpecs(schemaPath = path.resolve("prisma", "schema.prisma")): IndexSpec[] {
  const text = fs.readFileSync(schemaPath, "utf8");
  const out: IndexSpec[] = [];
  for (const m of Prisma.dmmf.datamodel.models) {
    const body = text.match(new RegExp(`\\nmodel ${m.name} \\{\\n([^}]*)\\}`))?.[1] ?? "";
    const fields = new Map(m.fields.map((f) => [f.name, f]));
    const scalar = (n: string) => {
      const f = fields.get(n);
      if (!f || f.kind === "object") throw new Error(`${m.name}: unknown index field ${n}`);
      return f;
    };
    const add = (names: string[], unique: boolean) => {
      const fs_ = names.map(scalar);
      if (fs_.length === 1 && fs_[0].isId) return; // _id is always indexed
      const keys = fs_.map(col);
      const name = `${m.name}_${names.join("_")}_${unique ? "key" : "idx"}`;
      if (out.some((o) => o.collection === m.name && o.keys.join() === keys.join() && (o.unique || !unique))) return; // already covered
      const partialOn = unique ? fs_.filter((f) => !f.isRequired).map((f) => ({ field: col(f), type: f.kind === "enum" ? "string" : (BSON_TYPE[f.type] ?? "string") })) : [];
      out.push({ collection: m.name, name, keys, unique, partialOn });
    };
    for (const f of m.fields) if (f.isUnique) add([f.name], true);
    for (const u of m.uniqueIndexes) add(u.fields as string[], true);
    for (const [, list] of body.matchAll(/@@index\(\[([^\]]+)\]/g)) add(list.split(",").map((s) => s.trim()), false);
    // Foreign keys: MongoDB never indexes them implicitly; cascades, includes and joins all filter on them.
    for (const f of m.fields) {
      if (f.kind !== "object" || !f.relationFromFields?.length) continue;
      const fk = f.relationFromFields as string[];
      const covered = out.some((o) => o.collection === m.name && fk.every((k, i) => o.keys[i] === col(scalar(k))));
      if (!covered) add(fk, false);
    }
  }
  return out;
}

/** Creates (or confirms) every index. Idempotent; an existing index with the same name and options is left alone. */
export async function ensureIndexes(db: Db, log: (s: string) => void = console.log): Promise<IndexSpec[]> {
  const specs = indexSpecs();
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const name of new Set(specs.map((s) => s.collection))) if (!existing.has(name)) await db.createCollection(name);
  for (const s of specs) {
    const desc: IndexDescription = { key: Object.fromEntries(s.keys.map((k) => [k, 1])), name: s.name };
    if (s.unique) desc.unique = true;
    if (s.partialOn.length) desc.partialFilterExpression = Object.fromEntries(s.partialOn.map((p) => [p.field, { $type: p.type }]));
    await db.collection(s.collection).createIndexes([desc]);
  }
  log(`Indexes ensured: ${specs.length} (${specs.filter((s) => s.unique).length} unique, ${specs.filter((s) => s.partialOn.length).length} partial).`);
  return specs;
}
