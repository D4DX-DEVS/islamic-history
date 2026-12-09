// Read-only consistency check of the MongoDB data against prisma/schema.prisma:
//  - every document has every scalar field of its model (an absent field breaks `field: null` filters, see src/lib/db.ts);
//  - every non-null foreign key points at an existing document.
// Usage: npm run db:check   (reads MONGODB_URI from the environment / .env). Exit code 1 when a problem is found.
import { Prisma } from "@prisma/client";
import { MongoClient } from "mongodb";
import { loadDotEnv } from "./mongo/env.mts";

loadDotEnv();
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");
const client = await MongoClient.connect(uri);
const db = client.db();
let problems = 0;
try {
  for (const m of Prisma.dmmf.datamodel.models) {
    const col = db.collection(m.name);
    const scalars = m.fields.filter((f) => f.kind !== "object").map((f) => (f.isId ? "_id" : (f.dbName ?? f.name)));
    const missing = await col.countDocuments({ $or: scalars.map((f) => ({ [f]: { $exists: false } })) });
    if (missing) { problems++; console.log(`${m.name}: ${missing} document(s) missing fields`); }
    for (const rel of m.fields) {
      const from = rel.relationFromFields as string[] | undefined;
      if (rel.kind !== "object" || from?.length !== 1) continue;
      const ids = (await col.distinct(from[0], { [from[0]]: { $type: "string" } })) as string[];
      if (!ids.length) continue;
      const found = await db.collection(rel.type).countDocuments({ _id: { $in: ids } } as object);
      if (found < ids.length) { problems++; console.log(`${m.name}.${from[0]}: ${ids.length - found} dangling reference(s) to ${rel.type}`); }
    }
  }
} finally {
  await client.close();
}
console.log(problems ? `${problems} problem(s) found.` : "OK: every document has all fields and every reference resolves.");
if (problems) process.exit(1);
