// Copies every existing media-library file (and image thumbnail) from local storage (./.uploads) to DigitalOcean Spaces, then
// verifies each object's size in the bucket. Database rows are NOT changed: they keep `/media/<key>`, which the app maps to the
// CDN when Spaces is configured. Local files are kept as the rollback copy. Safe to re-run (objects already present are checked,
// not re-uploaded).
//   npm run media:to-spaces              copy + verify
//   npm run media:to-spaces -- --dry-run list what would be copied
// Reads MONGODB_URI and DO_SPACES_* from the environment / .env.
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { MongoClient } from "mongodb";
import { loadDotEnv } from "./mongo/env.mts";
import { SpacesStorage, spacesConfig } from "../src/server/storage/index.ts";
import { isSafeKey, keyFromUrl } from "../src/lib/media-types.ts";

loadDotEnv();
const DRY = process.argv.includes("--dry-run");
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");
const cfg = spacesConfig();
if (!cfg && !DRY) throw new Error("DigitalOcean Spaces is not configured (DO_SPACES_KEY, DO_SPACES_SECRET, DO_SPACES_ENDPOINT, DO_SPACES_BUCKET, DO_SPACES_CDN_ENDPOINT)");
const spaces = cfg ? new SpacesStorage(cfg) : null;
const root = path.resolve(".uploads");

const mongo = await MongoClient.connect(uri);
const rows = await mongo.db().collection("Media").find({}, { projection: { url: 1, kind: 1, mimeType: 1 } }).toArray();
await mongo.close();

type Item = { key: string; type: string };
const items: Item[] = [];
let external = 0;
for (const r of rows) {
  const key = keyFromUrl(String(r.url));
  if (!key || !isSafeKey(key)) { external++; continue; } // not a media-library file (e.g. an external URL): nothing to copy
  items.push({ key, type: String(r.mimeType ?? "application/octet-stream") });
  if (r.kind === "IMAGE") items.push({ key: key.replace(/\.[a-z0-9]+$/, "-t.webp"), type: "image/webp" });
}

let copied = 0, present = 0, missing = 0, failed = 0;
for (const it of items) {
  const file = path.join(root, it.key);
  const local = await stat(file).catch(() => null);
  if (!local) { missing++; console.warn(`MISSING locally: ${it.key}`); continue; }
  if (DRY || !spaces) { console.log(`would copy ${it.key} (${local.size} bytes, ${it.type})`); continue; }
  try {
    const remote = await spaces.stat(it.key);
    if (remote) {
      if (remote.size !== local.size) throw new Error(`size differs in bucket (${remote.size} vs ${local.size})`);
      present++;
      continue;
    }
    await spaces.put(it.key, await readFile(file), { contentType: it.type });
    const after = await spaces.stat(it.key);
    if (after?.size !== local.size) throw new Error(`verification failed (${after?.size ?? "none"} vs ${local.size})`);
    copied++;
  } catch (e) {
    failed++;
    console.error(`FAILED ${it.key}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
console.log(`Media rows: ${rows.length} (${external} external URLs skipped). Files: ${items.length}. Copied: ${copied}. Already in bucket: ${present}. Missing locally: ${missing}. Failed: ${failed}.${DRY ? " (dry run)" : ""}`);
if (failed) process.exit(1);
