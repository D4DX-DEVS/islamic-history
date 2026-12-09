// Creates every MongoDB collection and index the app needs (replaces `prisma db push`, see scripts/mongo/indexes.mts for why).
// Usage: npm run db:indexes   (reads MONGODB_URI from the environment / .env). Safe to run repeatedly.
import { MongoClient } from "mongodb";
import { ensureIndexes } from "./mongo/indexes.mts";
import { loadDotEnv } from "./mongo/env.mts";

loadDotEnv();
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");
const client = await MongoClient.connect(uri);
try {
  await ensureIndexes(client.db());
} finally {
  await client.close();
}
