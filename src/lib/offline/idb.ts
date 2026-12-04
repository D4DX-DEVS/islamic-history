// Minimal promise wrapper over IndexedDB (no dependency). Every call rejects if IndexedDB is unavailable; callers handle that.
import { DB_NAME } from "./constants";

export type StoreName = "outbox" | "guestBookmarks" | "downloads";

let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { dbp = null; reject(new Error("indexedDB unavailable")); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("outbox", { keyPath: "key" });
      db.createObjectStore("guestBookmarks", { keyPath: "id" });
      db.createObjectStore("downloads", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbp = null; reject(req.error); };
  });
  return dbp;
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const r = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(r.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const idbAll = <T>(store: StoreName) => run<T[]>(store, "readonly", (s) => s.getAll() as IDBRequest<T[]>);
export const idbPut = <T>(store: StoreName, v: T) => run(store, "readwrite", (s) => s.put(v)).then(() => undefined);
export const idbDelete = (store: StoreName, key: string) => run(store, "readwrite", (s) => s.delete(key)).then(() => undefined);
export const idbClear = (store: StoreName) => run(store, "readwrite", (s) => s.clear()).then(() => undefined);
