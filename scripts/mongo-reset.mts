// Development only: drops the MongoDB database named in MONGODB_URI and recreates its collections and indexes (then `npm run
// db:reset` seeds it). Refuses any host other than localhost / 127.0.0.1, so it can never wipe a managed (Atlas / DigitalOcean) database.
import { MongoClient } from "mongodb";
import { loadDotEnv } from "./mongo/env.mts";
import { ensureIndexes } from "./mongo/indexes.mts";

loadDotEnv();
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is not set");
const hosts = uri.replace(/^mongodb(\+srv)?:\/\//, "").split("/")[0].split("@").pop()!.split(",").map((h) => h.split(":")[0]);
if (!hosts.every((h) => h === "localhost" || h === "127.0.0.1")) throw new Error("db:reset only runs against a local MongoDB (localhost / 127.0.0.1)");
const client = await MongoClient.connect(uri);
try {
  const db = client.db();
  await db.dropDatabase();
  console.log(`Dropped local database "${db.databaseName}".`);
  await ensureIndexes(db);
} finally {
  await client.close();
}
