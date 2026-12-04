// Offline write queue (FR-70). Pure queue logic over a storage adapter so it can be unit-tested without IndexedDB.
import { OUTBOX_MAX_BATCH } from "./constants";

export type Op =
  | { key: string; kind: "bookmark"; target: "ARTICLE" | "PERSON" | "EVENT" | "PLACE"; slug: string; desired: boolean; at: number }
  | { key: string; kind: "quiz"; quizSlug: string; score: number; total: number; at: number }
  | { key: string; kind: "progress"; slug: string; percent: number; completed: boolean; at: number };
export type NewOp =
  | { kind: "bookmark"; target: "ARTICLE" | "PERSON" | "EVENT" | "PLACE"; slug: string; desired: boolean }
  | { kind: "quiz"; quizSlug: string; score: number; total: number }
  | { kind: "progress"; slug: string; percent: number; completed: boolean };

export type OpResult = { key: string; ok: boolean; code?: string };
export type OutboxStore = { all(): Promise<Op[]>; put(op: Op): Promise<void>; remove(key: string): Promise<void> };

/** Codes after which retrying cannot help: the op is dropped. Anything else (sign-in, rate limit, network) keeps it queued. */
export const PERMANENT_CODES = new Set(["INVALID", "NOT_FOUND"]);

export const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** Same-target bookmark ops collapse into the latest desired state; progress keeps the furthest. Quiz attempts all stay. */
export function supersedes(older: Op, newer: Op): boolean {
  if (older.kind === "bookmark" && newer.kind === "bookmark") return older.target === newer.target && older.slug === newer.slug;
  if (older.kind === "progress" && newer.kind === "progress") return older.slug === newer.slug && newer.percent >= older.percent;
  return false;
}

export async function enqueue(store: OutboxStore, input: NewOp, now = Date.now()): Promise<Op> {
  const op = { ...input, key: newKey(), at: now } as Op;
  for (const old of await store.all()) if (supersedes(old, op)) await store.remove(old.key);
  await store.put(op);
  return op;
}

export function chunk<T>(items: T[], size = OUTBOX_MAX_BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export type SendResult = { ok: true; results: OpResult[] } | { ok: false; code: string };

/** Replays the queue oldest-first in batches of <=100. Ops answered ok (or permanently invalid) are removed; the rest stay. */
export async function flush(store: OutboxStore, send: (ops: Op[]) => Promise<SendResult>): Promise<{ sent: number; remaining: number; stopped?: string }> {
  const ops = (await store.all()).sort((a, b) => a.at - b.at);
  let sent = 0;
  for (const batch of chunk(ops)) {
    let r: SendResult;
    try { r = await send(batch); } catch { return { sent, remaining: ops.length - sent, stopped: "NETWORK" }; }
    if (!r.ok) return { sent, remaining: ops.length - sent, stopped: r.code };
    const byKey = new Map(r.results.map((x) => [x.key, x]));
    for (const op of batch) {
      const res = byKey.get(op.key);
      if (res && (res.ok || (res.code && PERMANENT_CODES.has(res.code)))) { await store.remove(op.key); sent++; }
    }
  }
  return { sent, remaining: (await store.all()).length };
}
