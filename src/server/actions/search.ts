"use server";
import { popularSearches } from "@/lib/search/service";

/** Popular searches: top queries (results > 0, last 30 days, at least 2 searches). Read-only, anonymous, query text only. */
export async function getPopularSearches(): Promise<string[]> {
  try { return await popularSearches(8); } catch (e) { console.error("popularSearches failed", e); return []; }
}
