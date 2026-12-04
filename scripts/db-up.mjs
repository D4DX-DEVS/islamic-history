// Starts a local real PostgreSQL (embedded-postgres) on port 5432 for development only.
// Production: set DATABASE_URL to a managed PostgreSQL instead.
// NOTE: the cluster may be initialised with a non-UTF8 Windows encoding, so the app database is created explicitly as UTF8
// (Malayalam/Arabic text cannot be stored otherwise).
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";

const DB = "islamic_history_utf8";
const dir = "./.pgdata";
const pg = new EmbeddedPostgres({ databaseDir: dir, user: "postgres", password: "postgres", port: 5432, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"] });
if (!fs.existsSync(dir + "/PG_VERSION")) await pg.initialise();
await pg.start();
const c = pg.getPgClient("postgres");
await c.connect();
const { rowCount } = await c.query("select 1 from pg_database where datname = $1", [DB]);
if (!rowCount) await c.query(`CREATE DATABASE ${DB} ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'`);
await c.end();
console.log(`PostgreSQL ready: postgresql://postgres:postgres@localhost:5432/${DB}`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on("SIGINT", stop); process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
