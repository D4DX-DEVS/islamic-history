"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, DownloadCloud, Headphones, RotateCcw, RotateCw, SkipBack, SkipForward } from "lucide-react";
import { S as O } from "@/i18n/strings-offline";
import { useOfflineDownloadsFlag } from "@/lib/offline/flags";
import { hasCacheApi, hasSavedUrl, saveAudioOnly } from "@/lib/offline/downloads";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { toast } from "@/components/ui/toaster";

const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP = [0, 5, 10, 15, 30];
const btn = "min-h-11 rounded-xl border border-[color:var(--line)] bg-brown px-3 text-sm font-bold text-amber-soft hover:bg-brown-900 disabled:opacity-60";
const ctl = "min-h-11 rounded-xl border border-[color:var(--line)] px-3 text-sm font-bold hover:bg-amber/20";

export type PlaylistItem = { slug: string; title: string; audioUrl: string };

/**
 * Narration player (FR-14/105). Shows an honest notice when there is no audio.
 * With `playlist` (era/path pages, FR-38) it plays the items back to back like a podcast with previous/next and Media Session actions.
 */
export function AudioPlayer({ src: srcProp, title: titleProp, locale, playlist }: { src?: string; title: string; locale: Locale; playlist?: PlaylistItem[] }) {
  const s = S[locale].reader;
  const o = O[locale];
  const list = playlist && playlist.length > 0 ? playlist : null;
  const [idx, setIdx] = useState(0);
  const autoplay = useRef(false);
  const src = list ? list[Math.min(idx, list.length - 1)].audioUrl : srcProp;
  const title = list ? list[Math.min(idx, list.length - 1)].title : titleProp;
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [dl, setDl] = useState(false);
  const dlEnabled = useOfflineDownloadsFlag();
  const ref = useRef<HTMLAudioElement>(null);
  const [speed, setSpeed] = useState(1);
  const [sleep, setSleep] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const skip = useCallback((d: number) => {
    const a = ref.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(a.duration || Infinity, a.currentTime + d));
  }, []);

  useEffect(() => { if (ref.current) ref.current.playbackRate = speed; }, [speed, src]);

  const go = useCallback((d: number) => {
    if (!list) return;
    setIdx((i) => { const n = i + d; return n < 0 || n >= list.length ? i : n; });
    autoplay.current = true;
  }, [list]);
  const hasNext = !!list && idx < list.length - 1;
  const hasPrev = !!list && idx > 0;

  // A new track starts playing by itself only when the user (or the previous track ending) asked for it.
  useEffect(() => {
    if (autoplay.current && ref.current) { autoplay.current = false; void ref.current.play().catch(() => {}); }
  }, [src]);

  useEffect(() => {
    let live = true;
    setOfflineSaved(false);
    if (src && hasCacheApi()) hasSavedUrl(src).then((v) => { if (live) setOfflineSaved(v); }).catch(() => {});
    return () => { live = false; };
  }, [src]);

  async function download() {
    if (!src) return;
    setDl(true);
    try { await saveAudioOnly(src, title); setOfflineSaved(true); toast.success(o.audioDlToast); }
    catch { toast.error(o.audioDlFail); }
    finally { setDl(false); }
  }

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!sleep) return;
    timer.current = setTimeout(() => { ref.current?.pause(); setSleep(0); toast(s.sleepDone); }, sleep * 60_000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [sleep, s.sleepDone]);

  useEffect(() => {
    if (!src || typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    try {
      ms.metadata = new MediaMetadata({ title, artist: S[locale].reader.audio });
      ms.setActionHandler("play", () => void ref.current?.play());
      ms.setActionHandler("pause", () => ref.current?.pause());
      ms.setActionHandler("seekbackward", () => skip(-15));
      ms.setActionHandler("seekforward", () => skip(15));
      ms.setActionHandler("nexttrack", hasNext ? () => go(1) : null);
      ms.setActionHandler("previoustrack", hasPrev ? () => go(-1) : null);
    } catch { /* partial Media Session support */ }
    return () => {
      for (const a of ["play", "pause", "seekbackward", "seekforward", "nexttrack", "previoustrack"] as const) { try { ms.setActionHandler(a, null); } catch { /* ignore */ } }
    };
  }, [src, title, locale, skip, go, hasNext, hasPrev]);

  if (!src)
    return (
      <p className="flex items-center gap-2 rounded-2xl border border-dashed border-[color:var(--line)] px-4 py-3 text-sm text-[color:var(--muted)]">
        <Headphones size={18} aria-hidden /> {s.audioNone}
      </p>
    );

  return (
    <section aria-label={s.audio} className="flex flex-col gap-3 rounded-2xl border border-[color:var(--line)] bg-[color:var(--card)] p-4">
      <h2 className="flex items-center gap-2 font-head text-[color:var(--heading)] text-base font-bold"><Headphones size={18} aria-hidden /> {s.audio}</h2>
      {list && <p className="text-sm font-semibold" aria-live="polite">{o.playlist} · {o.nowPlaying(idx + 1, list.length, title)}</p>}
      <audio ref={ref} controls preload="none" src={src} className="w-full" onEnded={() => { if (hasNext) go(1); }}>{s.audioUnsupported}</audio>
      <div className="flex flex-wrap items-center gap-3">
        {list && <button type="button" className={`${btn} inline-flex items-center gap-1.5`} onClick={() => go(-1)} disabled={!hasPrev}><SkipBack size={16} aria-hidden /><span className="sr-only">{o.prev}</span></button>}
        {list && <button type="button" className={`${btn} inline-flex items-center gap-1.5`} onClick={() => go(1)} disabled={!hasNext}><SkipForward size={16} aria-hidden /><span className="sr-only">{o.next}</span></button>}
        <button type="button" className={`${btn} inline-flex items-center gap-1.5`} onClick={() => skip(-15)}><RotateCcw size={16} aria-hidden /> 15 <span className="sr-only">{s.skipBack}</span></button>
        <button type="button" className={`${btn} inline-flex items-center gap-1.5`} onClick={() => skip(15)}>15 <RotateCw size={16} aria-hidden /><span className="sr-only">{s.skipFwd}</span></button>
        {dlEnabled && hasCacheApi() && (offlineSaved
          ? <span className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold"><CheckCircle2 size={16} aria-hidden /> {o.audioSaved}</span>
          : <button type="button" className={`${btn} inline-flex items-center gap-1.5`} onClick={download} disabled={dl}><DownloadCloud size={16} aria-hidden /> {dl ? o.saving : o.audioDownload}</button>)}
        <label className="flex items-center gap-2 text-sm font-semibold">
          {s.speed}
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className={`${ctl} bg-transparent`}>
            {SPEEDS.map((v) => <option key={v} value={v}>{v}x</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          {s.sleep}
          <select value={sleep} onChange={(e) => { const v = Number(e.target.value); setSleep(v); if (v) toast(`${s.sleepSet}: ${v} ${s.sleepMin}`); }} className={`${ctl} bg-transparent`}>
            {SLEEP.map((v) => <option key={v} value={v}>{v === 0 ? s.sleepOff : `${v} ${s.sleepMin}`}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
}
