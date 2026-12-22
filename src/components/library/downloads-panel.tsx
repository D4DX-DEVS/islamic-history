"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/states";
import { toast } from "@/components/ui/toaster";
import { S } from "@/i18n/strings-offline";
import type { Locale } from "@/i18n/messages";
import { hasCacheApi, listRecords, recordHref, removeRecord, type DownloadRecord } from "@/lib/offline/downloads";
import { formatBytes } from "@/lib/offline/size-estimate";

const CHANGED = "ih-downloads-changed";

/** Downloads kept on this device (they are not stored in the account). null until read. Re-read when the window regains focus,
 *  so something saved in another browser tab appears here. */
function useDownloads(): DownloadRecord[] | null {
  const [recs, setRecs] = useState<DownloadRecord[] | null>(null);
  const refresh = useCallback(async () => { setRecs((await listRecords()).filter((r) => r.kind !== "shared")); }, []);
  useEffect(() => {
    void refresh();
    window.addEventListener(CHANGED, refresh);
    window.addEventListener("focus", refresh);
    return () => { window.removeEventListener(CHANGED, refresh); window.removeEventListener("focus", refresh); };
  }, [refresh]);
  return recs;
}

/** Number shown on the library's Downloads tab. */
export function DownloadsCount() {
  return <>{useDownloads()?.length ?? 0}</>;
}

/** Articles save the browser title, which ends with the site name. */
const cleanTitle = (t: string) => t.replace(/ · (ഇസ്‌ലാമിക ചരിത്രം|Islamic History)$/, "");

export function DownloadsPanel({ locale, title }: { locale: Locale; title: string }) {
  const s = S[locale];
  const recs = useDownloads();
  const [del, setDel] = useState<DownloadRecord | null>(null);

  if (recs === null) return null;
  return (
    <>
      {recs.length === 0 ? <EmptyState title={title} hint={hasCacheApi() ? s.storageEmpty : s.unsupported} /> : (
        <Card className="p-5">
          <ul className="grid gap-2">
            {recs.map((r) => {
              const href = recordHref(r), name = cleanTitle(r.title);
              return (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cream-300 bg-cream-50 p-3">
                  <div className="min-w-0 flex-1">
                    {href ? <Link href={href} className="block font-semibold underline-offset-4 hover:underline">{name}</Link> : <span className="block font-semibold">{name}</span>}
                    <span className="block text-sm text-brown-600">{s.kinds[r.kind === "shared" ? "article" : r.kind]} · {formatBytes(r.bytes)} · {new Date(r.savedAt).toLocaleDateString(locale)}</span>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => setDel(r)} aria-label={s.deleteOne(name)}><Trash2 size={16} aria-hidden /> {s.confirm}</Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <ConfirmDialog
        open={del !== null}
        onOpenChange={(o) => { if (!o) setDel(null); }}
        title={s.deleteOneTitle}
        description={del ? cleanTitle(del.title) : undefined}
        confirmLabel={s.confirm}
        cancelLabel={s.cancel}
        onConfirm={async () => {
          if (del) await removeRecord(del.id);
          window.dispatchEvent(new Event(CHANGED));
          toast(s.removedToast);
        }}
      />
    </>
  );
}
