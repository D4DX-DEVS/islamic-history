"use client";
import { useEffect, useRef, useState } from "react";
import { Download, DownloadCloud } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { S } from "@/i18n/strings-offline";
import type { Locale } from "@/i18n/messages";
import { downloadPlan, hasCacheApi, listRecords, probeSizes, removeRecord } from "@/lib/offline/downloads";
import { browserSaveData, useOfflineDownloadsFlag } from "@/lib/offline/flags";
import { estimateTotal, formatBytes, withExpectedImages, type Estimate } from "@/lib/offline/size-estimate";

const btn = "inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-brown bg-brown px-4 text-sm font-bold text-amber-soft hover:bg-brown-900 disabled:opacity-60";
const iconBtn = "inline-grid size-12 place-items-center rounded-xl bg-brown text-amber-soft hover:bg-brown-900";

type Phase = "idle" | "estimating" | "ready" | "downloading";

/** "Download era" / "Download path": estimate size first, then download with progress and cancel (FR-68). */
export function DownloadPackage(props: { kind: "era" | "path"; slug: string; title: string; articleSlugs: string[]; audioUrls?: string[]; locale: Locale; dataSaver?: boolean }) {
  const { kind, slug, title, articleSlugs, locale } = props;
  const audioUrls = props.audioUrls ?? [];
  const s = S[locale];
  const enabled = useOfflineDownloadsFlag();
  const [supported, setSupported] = useState(false);
  const [saved, setSaved] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [est, setEst] = useState<Estimate | null>(null);
  const [media, setMedia] = useState(true);
  const [prog, setProg] = useState<[number, number]>([0, 0]);
  const ctl = useRef<AbortController | null>(null);
  const saver = !!props.dataSaver || (typeof navigator !== "undefined" && browserSaveData());
  const id = `${kind}:${slug}`;
  const pages = [`/${kind === "era" ? "eras" : "paths"}/${slug}`, ...articleSlugs.map((a) => `/articles/${a}`)];

  useEffect(() => {
    setSupported(hasCacheApi());
    setMedia(!saver);
    let live = true;
    listRecords().then((r) => { if (live) setSaved(r.some((x) => x.id === id)); });
    return () => { live = false; ctl.current?.abort(); };
  }, [id, saver]);

  if (!enabled || !supported) return null;
  if (articleSlugs.length === 0) return <p className="text-sm text-brown-600">{s.dlNone}</p>;

  async function compute(m: boolean) {
    setPhase("estimating");
    ctl.current = new AbortController();
    const items = [
      ...pages.map((url) => ({ url, kind: "page" as const })),
      ...(m ? audioUrls.map((url) => ({ url, kind: "audio" as const })) : []),
    ];
    const { probes } = await probeSizes(items, ctl.current.signal);
    setEst(estimateTotal(withExpectedImages(probes, articleSlugs.length, m)));
    setPhase("ready");
  }

  function estimate() {
    if (!navigator.onLine) { toast.error(s.needOnline); return; }
    void compute(media);
  }

  async function start() {
    setPhase("downloading");
    setProg([0, pages.length]);
    ctl.current = new AbortController();
    try {
      const r = await downloadPlan({ id, kind, title, pages, audio: audioUrls, includeMedia: media }, (d, t) => setProg([d, t]), ctl.current.signal);
      setSaved(true);
      toast.success(r.skipped ? `${s.dlDone} · ${s.dlSkipped(r.skipped)}` : s.dlDone);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") toast(s.dlCancelled);
      else toast.error(s.saveFailed);
    } finally { setPhase("idle"); setEst(null); }
  }

  const cancel = () => { ctl.current?.abort(); if (phase !== "downloading") { setPhase("idle"); setEst(null); } };
  const label = kind === "era" ? s.dlEra : s.dlPath;

  if (phase === "idle")
    return (
      <div className="flex flex-wrap items-center gap-3">
        {saved ? (
          <>
            <span className="text-sm font-semibold">{s.dlSaved}</span>
            <button type="button" className={btn} onClick={async () => { await removeRecord(id).catch(() => {}); setSaved(false); toast(s.removedToast); }}>{s.dlRemove}</button>
          </>
        ) : kind === "era" ? (
          <button type="button" className={iconBtn} onClick={estimate} aria-label={label} title={label}><Download size={22} aria-hidden /></button>
        ) : (
          <button type="button" className={btn} onClick={estimate}><DownloadCloud size={16} aria-hidden /> {label}</button>
        )}
      </div>
    );

  return (
    <div role="group" aria-label={label} className="flex max-w-xl flex-col gap-3 rounded-2xl border border-cream-400 p-4">
      {phase === "estimating" && <p role="status" className="text-sm">{s.dlCheck}</p>}
      {phase === "ready" && est && (
        <>
          <p role="status" className="text-sm font-semibold">{s.dlEstimate(formatBytes(est.bytes), est.exact, articleSlugs.length)}</p>
          {saver && <p className="text-xs text-brown-600">{s.dlDataSaver}</p>}
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={media} onChange={(e) => { setMedia(e.target.checked); void compute(e.target.checked); }} className="size-5" />
            {s.dlMedia}
          </label>
        </>
      )}
      {phase === "downloading" && (
        <>
          <progress value={prog[0]} max={Math.max(1, prog[1])} aria-label={label} className="w-full" />
          <p role="status" className="text-sm">{s.dlProgress(prog[0], prog[1])}</p>
        </>
      )}
      <div className="flex gap-3">
        {phase === "ready" && <button type="button" className={btn} onClick={start}>{s.dlStart}</button>}
        <button type="button" className={btn} onClick={cancel}>{s.dlCancel}</button>
      </div>
    </div>
  );
}
