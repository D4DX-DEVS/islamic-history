"use client";
import { useCallback, useEffect, useState } from "react";
import { HardDrive, Trash2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { S } from "@/i18n/strings-offline";
import type { Locale } from "@/i18n/messages";
import { hasCacheApi, listRecords, removeAll, removeRecord, type DownloadRecord } from "@/lib/offline/downloads";
import { formatBytes, usagePercent } from "@/lib/offline/size-estimate";

const btn = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-brown text-amber-soft px-4 text-sm font-bold hover:bg-brown-900 disabled:opacity-60";

/** Downloaded content, usage vs quota, delete one / all, persistent-storage request (FR-69). */
export function StorageManager({ locale }: { locale: Locale }) {
  const s = S.en; // Text is in English like the rest of Settings; `locale` still formats the dates.
  const [supported, setSupported] = useState(true);
  const [recs, setRecs] = useState<DownloadRecord[]>([]);
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [del, setDel] = useState<DownloadRecord | "all" | null>(null);

  const refresh = useCallback(async () => {
    setRecs((await listRecords()).filter((r) => r.kind !== "shared"));
    try {
      const e = await navigator.storage?.estimate?.();
      setUsage(e && e.quota ? { used: e.usage ?? 0, quota: e.quota } : null);
      setPersisted((await navigator.storage?.persisted?.()) ?? null);
    } catch { setUsage(null); }
  }, []);

  useEffect(() => { setSupported(hasCacheApi()); void refresh(); }, [refresh]);

  async function persist() {
    if (!navigator.storage?.persist) { toast(s.persistNo); return; }
    const ok = await navigator.storage.persist();
    setPersisted(ok);
    toast(ok ? s.persistOn : s.persistDenied);
  }

  const total = recs.reduce((n, r) => n + r.bytes, 0);
  return (
    <section aria-labelledby="offline-storage" className="rounded-2xl border border-cream-300 bg-cream-50 p-5">
      <h2 id="offline-storage" className="mb-3 flex items-center gap-2 font-head text-[color:var(--heading)] text-xl"><HardDrive size={20} aria-hidden /> {s.storageTitle}</h2>
      {!supported ? <p className="text-sm text-brown-600">{s.unsupported}</p> : (
        <div className="grid gap-4">
          {usage ? (
            <div>
              <p className="text-sm font-semibold">{s.storageUsage(formatBytes(usage.used), formatBytes(usage.quota))}</p>
              <progress value={usagePercent(usage.used, usage.quota)} max={100} aria-label={s.storageTitle} className="mt-1 w-full" />
            </div>
          ) : <p className="text-sm text-brown-600">{s.storageUnknown}</p>}
          {recs.length === 0 ? <p className="text-sm text-brown-600">{s.storageEmpty}</p> : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {recs.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-cream-300 px-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.title}</span>
                    <span className="text-xs text-brown-600">{s.kinds[r.kind === "shared" ? "article" : r.kind]} · {formatBytes(r.bytes)} · {new Date(r.savedAt).toLocaleDateString(locale)}</span>
                  </span>
                  <button type="button" className={btn} onClick={() => setDel(r)} aria-label={s.deleteOne(r.title)}><Trash2 size={16} aria-hidden /> {s.confirm}</button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-3">
            {recs.length > 0 && <button type="button" className={btn} onClick={() => setDel("all")}>{s.deleteAll} ({formatBytes(total)})</button>}
            {persisted ? <span className="text-sm font-semibold">{s.persistOn}</span> : <button type="button" className={btn} onClick={persist}>{s.persist}</button>}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={del !== null}
        onOpenChange={(o) => { if (!o) setDel(null); }}
        title={del === "all" ? s.deleteAllTitle : s.deleteOneTitle}
        description={del === "all" ? s.deleteAllBody : del ? del.title : undefined}
        confirmLabel={s.confirm}
        cancelLabel={s.cancel}
        onConfirm={async () => {
          if (del === "all") { await removeAll(); navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_RUNTIME" }); }
          else if (del) await removeRecord(del.id);
          await refresh();
          toast(s.removedToast);
        }}
      />
    </section>
  );
}
