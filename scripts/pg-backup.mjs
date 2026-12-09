// Logical backup of the PostgreSQL database before the MongoDB migration (pg_dump is not shipped with embedded-postgres).
// Writes backups/pg-<timestamp>/: schema.sql (the applied Prisma migrations, in order), one <Table>.json per table
// (rows as returned by `row_to_json`, so arrays/JSON/timestamps keep their exact values) and counts.json.
// Read-only: only SELECTs are run. Restore: apply schema.sql to an empty database, then load each JSON file
// (scripts/pg-restore.mjs).
// Usage: node scripts/pg-backup.mjs   (reads DATABASE_URL from .env)
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL ?? readEnv("DATABASE_URL");
if (!url) throw new Error("DATABASE_URL is not set");

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = path.resolve("backups", `pg-${stamp}`);
fs.mkdirSync(out, { recursive: true });

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"); // one consistent snapshot for every table

const migDir = path.resolve("prisma", "postgres", "migrations");
const migs = fs.readdirSync(migDir).filter((d) => fs.existsSync(path.join(migDir, d, "migration.sql"))).sort();
fs.writeFileSync(path.join(out, "schema.sql"), migs.map((d) => `-- ${d}\n${fs.readFileSync(path.join(migDir, d, "migration.sql"), "utf8")}`).join("\n\n"));

const { rows: tables } = await client.query(
  "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name",
);
const counts = {};
for (const { table_name: t } of tables) {
  const { rows } = await client.query(`SELECT row_to_json(x) AS r FROM "${t.replace(/"/g, '""')}" x`);
  fs.writeFileSync(path.join(out, `${t}.json`), JSON.stringify(rows.map((r) => r.r)));
  counts[t] = rows.length;
}
await client.query("COMMIT");
await client.end();
fs.writeFileSync(path.join(out, "counts.json"), JSON.stringify(counts, null, 2));
const total = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(`Backup written to ${out}: ${tables.length} tables, ${total} rows.`);

function readEnv(name) {
  try {
    const line = fs.readFileSync(".env", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${name}=`));
    return line?.slice(name.length + 1).replace(/^"|"$/g, "");
  } catch {
    return undefined;
  }
}
