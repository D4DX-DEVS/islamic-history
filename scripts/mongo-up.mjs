// Starts a local single-node MongoDB replica set on port 27017 for DEVELOPMENT and the integration tests only.
// A replica set (not a standalone server) is required: Prisma runs `$transaction` on MongoDB only against replica sets.
// Data persists in ./.mongodata (gitignored). The mongod binary is downloaded once by mongodb-memory-server.
// Production: set MONGODB_URI to a managed replica set (MongoDB Atlas, DigitalOcean Managed MongoDB) instead.
import fs from "node:fs";
import path from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const dbPath = path.resolve(".mongodata");
fs.mkdirSync(dbPath, { recursive: true });
const rs = await MongoMemoryReplSet.create({
  replSet: { name: "rs0", count: 1, storageEngine: "wiredTiger" },
  instanceOpts: [{ port: 27017, dbPath, ip: "127.0.0.1" }],
});
console.log(`MongoDB ready: mongodb://127.0.0.1:27017/islamic_history?replicaSet=rs0&directConnection=true`);
const stop = async () => {
  await rs.stop({ doCleanup: false, force: false }); // keep ./.mongodata
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
