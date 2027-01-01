"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Copy, Highlighter, NotebookPen, NotebookText, Share2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { excerpt } from "@/server/library/anchor";
import { TILE_ICON, actionTile } from "./action-tile";
import { useHighlights } from "./highlights-layer";

const tb = "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-bold text-cream hover:bg-white/15 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-amber disabled:opacity-50";

/** Floating toolbar shown above a text selection inside the article body. Same actions are available from the action bar buttons (keyboard / touch). */
export function SelectionToolbar() {
  const h = useHighlights();
  const [busy, setBusy] = useState(false);
  if (!h || !h.sel || typeof document === "undefined") return null;
  const { s, sel, status } = h;
  const guest = status === "guest";

  const copy = async () => {
    try { await navigator.clipboard.writeText(sel.text); toast.success(s.copied); } catch { toast.error(s.copyFailed); }
  };
  const share = async () => {
    setBusy(true);
    try {
      // 1) server refuses quotes that are not in the published article; 2) the BROWSER draws the card (correct Malayalam shaping).
      const res = await fetch(`/api/share-card/validate?slug=${encodeURIComponent(h.slug)}&q=${encodeURIComponent(excerpt(sel.text, 240))}`);
      const v = (await res.json().catch(() => null)) as { ok?: boolean; quote?: string; title?: { ml: string; en: string }; host?: string } | null;
      if (!res.ok || !v?.ok || !v.quote || !v.title) { toast(s.shareUnavailable); return; }
      const { renderShareCard } = await import("@/lib/share/canvas-card");
      const blob = await renderShareCard({ quote: v.quote, title: v.title, host: v.host ?? window.location.host });
      const file = new File([blob], "passage.png", { type: blob.type });
      if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); toast.success(s.shareDone); } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(s.failed); }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "passage.png"; document.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.success(s.shareDownloaded);
    } catch { toast(s.shareUnavailable); } finally { setBusy(false); }
  };

  const left = Math.min(Math.max(sel.left, 150), window.innerWidth + window.scrollX - 150);
  return createPortal(
    <div role="toolbar" aria-label={s.toolbar} style={{ position: "absolute", top: Math.max(sel.top - 56, window.scrollY + 8), left, transform: "translateX(-50%)", zIndex: 60 }}
      className="flex max-w-[calc(100vw-1rem)] flex-wrap items-center gap-1 rounded-xl bg-brown p-1 shadow-xl">
      {guest ? (
        <Link href="/sign-in" className={tb}>{s.guestToolbar}</Link>
      ) : (
        <>
          <button type="button" className={tb} onClick={() => h.highlightSelection("amber")}><Highlighter size={16} aria-hidden /> {s.highlight}</button>
          <button type="button" className={tb} onClick={() => h.setComposerOpen(true)}><NotebookPen size={16} aria-hidden /> {s.addNote}</button>
        </>
      )}
      <button type="button" className={tb} onClick={share} disabled={busy}><Share2 size={16} aria-hidden /> {s.shareImage}</button>
      <button type="button" className={tb} onClick={copy}><Copy size={16} aria-hidden /> {s.copy}</button>
    </div>,
    document.body,
  );
}

/** Action-bar buttons (replace the previously disabled Highlight / Note buttons). Work on the current selection, so keyboard users can select with Shift+arrows first. */
export function HighlightActionButtons() {
  const h = useHighlights();
  if (!h) return null;
  const { s } = h;
  const needSel = () => { const c = h.captureSelection(); if (!c) toast(s.selectHint); return c; };
  return (
    <>
      <button type="button" title={s.highlight} className={actionTile} onClick={() => { if (h.status === "guest") return toast(s.guestToolbar, { action: { label: s.signIn, onClick: () => (window.location.href = "/sign-in") } }); if (needSel()) void h.highlightSelection("amber"); }}>
        <Highlighter size={TILE_ICON} aria-hidden /><span className="sr-only">{s.highlight}</span>
      </button>
      <button type="button" title={s.addNote} className={actionTile} onClick={() => { if (h.status === "guest") return toast(s.guestToolbar, { action: { label: s.signIn, onClick: () => (window.location.href = "/sign-in") } }); if (needSel()) h.setComposerOpen(true); }}>
        <NotebookPen size={TILE_ICON} aria-hidden /><span className="sr-only">{s.addNote}</span>
      </button>
      <button type="button" title={s.notesCount(h.highlights.length)} className={actionTile} onClick={() => h.setPanelOpen(true)}>
        <NotebookText size={TILE_ICON} aria-hidden /><span className="sr-only">{s.notesCount(h.highlights.length)}</span>
        {h.highlights.length > 0 && <span aria-hidden data-count={h.highlights.length} className="absolute -end-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber px-1 text-xs font-bold text-brown-900 before:content-[attr(data-count)]" />}
      </button>
    </>
  );
}
