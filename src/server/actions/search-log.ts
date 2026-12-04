"use server";
import { db } from "@/lib/db";

/** Records a search (query + result count) for the CMS "searches with no results" report (FR-101). No user identifier stored for guests. */
export async function logSearch(query: string, results: number): Promise<void> {
  const q = query.trim().replace(/\s+/g, " ").slice(0, 200);
  if (q.length < 2) return;
  try { await db.searchLog.create({ data: { query: q.toLowerCase(), results } }); } catch (e) { console.error("logSearch failed", e); }
}
