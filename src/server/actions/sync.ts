"use server";
import { getCurrentUser } from "@/server/session";
import { rateLimit } from "@/server/rate-limit";
import { applyOps, batchSchema, mergeBookmarks, mergeSchema, type OpOutcome } from "@/lib/offline/sync-core";

type SyncRes = { ok: true; results: OpOutcome[] } | { ok: false; code: string };

/** Replays offline-queued writes (max 100 per call). Each op carries a client dedupe key; results are per op. */
export async function syncOps(input: unknown): Promise<SyncRes> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, code: "SIGN_IN_REQUIRED" };
  const p = batchSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  if (!rateLimit(`sync:${u.id}`, 30, 60_000)) return { ok: false, code: "RATE_LIMITED" };
  return { ok: true, results: await applyOps(u.id, p.data.ops) };
}

/** One-time merge of the guest's local bookmarks after sign-in/up. The client clears its local store only on ok. */
export async function mergeGuestData(input: unknown): Promise<{ ok: true; merged: number; skipped: number } | { ok: false; code: string }> {
  const u = await getCurrentUser();
  if (!u) return { ok: false, code: "SIGN_IN_REQUIRED" };
  const p = mergeSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  if (!rateLimit(`merge:${u.id}`, 10, 60_000)) return { ok: false, code: "RATE_LIMITED" };
  const r = await mergeBookmarks(u.id, p.data.bookmarks);
  return { ok: true, ...r };
}
