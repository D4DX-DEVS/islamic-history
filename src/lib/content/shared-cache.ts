// Cross-request cache for PUBLIC, read-only content (never anything about a visitor).
//
// Every page used to ask MongoDB for the same rarely-changing content again on each click (about 50 queries for one article
// page). Loaders wrapped in shared() keep their result between requests:
// - any write to a content table, from any CMS screen or scheduled job, drops it at once (the write hook in src/lib/db.ts);
// - a change made outside the app (a script run on the database) shows up after about a minute.
import "server-only";
import { createHash } from "node:crypto";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { CONTENT_TAG } from "./content-tag";

const MAX_AGE_S = 60; // same as the search index

// The store outlives a server and a deployment. Entries therefore belong to one database (a test copy never mixes with the
// real one) and to one deployment (new code never receives data in the shape an older version saved).
const SCOPE = createHash("sha256").update(`${process.env.MONGODB_URI ?? ""}|${process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA ?? ""}`).digest("hex").slice(0, 16);

/**
 * `key` must be unique per loader. Only the first `arity` arguments count, so `slugs.map(getPerson)` (which also passes an
 * index and the array) shares entries with `getPerson(slug)`. Within one request React's cache() still removes duplicates.
 * Results must be plain JSON (no Date, Map or class instance).
 */
export function shared<A extends unknown[], R>(key: string, load: (...args: A) => Promise<R>, arity = 1): (...args: A) => Promise<R> {
  // Scripts and tests run outside the Next server, where there is no such cache: they read the database directly.
  const stored = process.env.NEXT_RUNTIME ? unstable_cache(load, [SCOPE, key], { tags: [CONTENT_TAG], revalidate: MAX_AGE_S }) : load;
  const once = cache(stored);
  return (...args) => once(...(args.slice(0, arity) as A));
}
