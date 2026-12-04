"use client";
// Browser glue for the outbox: IndexedDB store, replay through the syncOps server action, Background Sync registration.
import { syncOps } from "@/server/actions/sync";
import { SYNC_TAG } from "./constants";
import { idbAll, idbDelete, idbPut } from "./idb";
import { enqueue, flush, type NewOp, type Op, type OutboxStore } from "./outbox";

export const idbOutbox: OutboxStore = {
  all: () => idbAll<Op>("outbox"),
  put: (op) => idbPut("outbox", op),
  remove: (k) => idbDelete("outbox", k),
};

let flushing: Promise<{ sent: number; remaining: number; stopped?: string }> | null = null;

/** Replays the queue now. Concurrent calls share one run. Safe to call when offline (it just stops with NETWORK). */
export function flushOutbox() {
  if (!flushing) {
    flushing = flush(idbOutbox, (ops) => syncOps({ ops })).catch(() => ({ sent: 0, remaining: -1, stopped: "ERROR" })).finally(() => { flushing = null; });
  }
  return flushing;
}

export async function pendingCount(): Promise<number> {
  try { return (await idbOutbox.all()).length; } catch { return 0; }
}

async function requestBackgroundSync() {
  try {
    const reg = await navigator.serviceWorker?.ready;
    const sync = (reg as unknown as { sync?: { register(tag: string): Promise<void> } } | undefined)?.sync;
    if (sync) await sync.register(SYNC_TAG);
  } catch { /* Background Sync unsupported (Safari/Firefox): the 'online' listener covers it */ }
}

/** Queue a write made while offline; it is replayed on 'online' (and via Background Sync where supported). */
export async function queueOp(op: NewOp): Promise<boolean> {
  try {
    await enqueue(idbOutbox, op);
    void requestBackgroundSync();
    return true;
  } catch { return false; }
}

export const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;
