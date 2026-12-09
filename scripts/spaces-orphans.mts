// Consistency check between the media library (MongoDB) and the Spaces bucket folder. Read-only: reports
//  - orphans: objects in the bucket that no Media row references (e.g. a delete whose object removal failed; listed in the log);
//  - missing: Media rows whose object (or image thumbnail) is not in the bucket.
// Usage: npm run media:check   (reads MONGODB_URI and DO_SPACES_* from the environment / .env)
import { ListObjectsV2Command } from "@aws-sdk/client-s3";
import { MongoClient } from "mongodb";
import { loadDotEnv } from "./mongo/env.mts";
import { SpacesStorage, spacesConfig } from "../src/server/storage/index.ts";
import { keyFromUrl } from "../src/lib/media-types.ts";

loadDotEnv();
const cfg = spacesConfig();
if (!cfg) throw new Error("DigitalOcean Spaces is not configured");
if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set");
const spaces = new SpacesStorage(cfg);

const mongo = await MongoClient.connect(process.env.MONGODB_URI);
const rows = await mongo.db().collection("Media").find({}, { projection: { url: 1, kind: 1 } }).toArray();
await mongo.close();
const expected = new Set<string>();
for (const r of rows) {
  const k = keyFromUrl(String(r.url));
  if (!k) continue;
  expected.add(k);
  if (r.kind === "IMAGE") expected.add(k.replace(/\.[a-z0-9]+$/, "-t.webp"));
}

const prefix = cfg.folder ? `${cfg.folder}/` : "";
const inBucket = new Set<string>();
let token: string | undefined;
do {
  const page = await spaces.client.send(new ListObjectsV2Command({ Bucket: cfg.bucket, Prefix: prefix, ContinuationToken: token }));
  for (const o of page.Contents ?? []) if (o.Key && !o.Key.slice(prefix.length).includes("/")) inBucket.add(o.Key.slice(prefix.length));
  token = page.IsTruncated ? page.NextContinuationToken : undefined;
} while (token);

const orphans = [...inBucket].filter((k) => !expected.has(k));
const missing = [...expected].filter((k) => !inBucket.has(k));
console.log(`Bucket objects: ${inBucket.size}. Expected: ${expected.size}. Orphans: ${orphans.length}. Missing: ${missing.length}.`);
for (const k of orphans) console.log(`orphan  ${k}`);
for (const k of missing) console.log(`missing ${k}`);
if (missing.length) process.exit(1);
