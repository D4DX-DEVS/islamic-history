"use client";
import { useEffect, useRef, useState } from "react";
import { CloudOff, DownloadCloud, Loader2 } from "lucide-react";
import { useDataSaver } from "@/components/site/data-saver";
import { toast } from "@/components/ui/toaster";
import { S } from "@/i18n/strings-offline";
import type { Locale } from "@/i18n/messages";
import { downloadPlan, hasCacheApi, listRecords, removeRecord } from "@/lib/offline/downloads";
import { browserSaveData, useOfflineDownloadsFlag } from "@/lib/offline/flags";

const btn = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-brown text-amber-soft px-4 text-sm font-bold hover:bg-brown-900 disabled:opacity-60";

/** Saves one article (HTML, its static chunks, cover/inline images and audio) into Cache Storage for offline reading (FR-67/68). */
export function OfflineSaveButton({ slug, locale }: { slug: string; locale: Locale }) {
  const s = S[locale];
  const enabled = useOfflineDownloadsFlag();
  const dataSaver = useDataSaver();
  const [supported, setSupported] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const ctl = useRef<AbortController | null>(null);
  const id = `article:${slug}`;

  useEffect(() => {
    setSupported(hasCacheApi());
    let live = true;
    listRecords().then((r) => { if (live) setSaved(r.some((x) => x.id === id)); });
    return () => { live = false; ctl.current?.abort(); };
  }, [id]);

  if (!enabled || !supported) return null;

  async function toggle() {
    if (saved) {
      await removeRecord(id).catch(() => {});
      setSaved(false);
      toast(s.removedToast);
      return;
    }
    if (!navigator.onLine) { toast.error(s.needOnline); return; }
    setBusy(true);
    ctl.current = new AbortController();
    try {
      await downloadPlan(
        { id, kind: "article", title: document.title || slug, pages: [`/articles/${slug}`], audio: [], includeMedia: !dataSaver && !browserSaveData() },
        () => {},
        ctl.current.signal,
      );
      setSaved(true);
      toast.success(s.savedToast);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(s.saveFailed);
    } finally { setBusy(false); }
  }

  const Icon = busy ? Loader2 : saved ? CloudOff : DownloadCloud;
  return (
    <button type="button" onClick={toggle} disabled={busy} aria-pressed={saved} className={btn}>
      <Icon size={16} className={busy ? "animate-spin" : undefined} aria-hidden /> {busy ? s.saving : saved ? `${s.saved} · ${s.removeSaved}` : s.save}
    </button>
  );
}
