"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/components/ui/toaster";
import { addHighlight, editHighlight, getMyArticleHighlights, removeHighlight } from "@/server/actions/library";
import type { HighlightView } from "@/server/library/highlights";
import { resolveAnchor, segmentsFor } from "@/server/library/anchor";
import { LIMITS } from "@/server/library/schemas";
import { getLS, type LibraryStrings } from "@/i18n/strings-library";
import type { Locale } from "@/i18n/messages";

export type Sel = { blockId: string; start: number; end: number; text: string; top: number; left: number };
export type Status = "loading" | "guest" | "ready";

type Ctx = {
  s: LibraryStrings; slug: string; lang: Locale; status: Status; highlights: HighlightView[];
  /** highlight ids (current language) whose passage could not be located in the text */
  unmatched: Set<string>; paintSupported: boolean;
  sel: Sel | null; captureSelection: () => Sel | null; clearSelection: () => void;
  panelOpen: boolean; setPanelOpen: (o: boolean) => void; focusId: string | null;
  composerOpen: boolean; setComposerOpen: (o: boolean) => void;
  highlightSelection: (color?: string, note?: string) => Promise<boolean>;
  saveNote: (id: string, note: string) => Promise<boolean>;
  setColor: (id: string, color: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  jumpTo: (id: string) => void;
};
const HCtx = createContext<Ctx | null>(null);
export const useHighlights = () => useContext(HCtx);

const COLORS: Record<string, string> = { amber: "232,160,64", green: "76,160,100", blue: "70,130,200", pink: "220,100,150" };
const ROOT = "[data-hl-root]";
const supportsPaint = () => typeof CSS !== "undefined" && "highlights" in CSS && typeof Highlight !== "undefined";

function blockOf(n: Node | null): HTMLElement | null {
  const el = n instanceof Element ? n : n?.parentElement ?? null;
  return el?.closest<HTMLElement>("[data-block-id]") ?? null;
}
function textNodes(el: HTMLElement): Text[] {
  const out: Text[] = [];
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) out.push(n as Text);
  return out;
}
/** Reads the current browser selection as {block, offsets in the block's plain text}. Null if empty/outside the article body/spanning blocks. */
function readSelection(): { sel: Sel | null; reason?: "oneBlock" } {
  const s = window.getSelection();
  if (!s || s.rangeCount === 0 || s.isCollapsed) return { sel: null };
  const r = s.getRangeAt(0);
  const root = document.querySelector(ROOT);
  if (!root || !root.contains(r.commonAncestorContainer)) return { sel: null };
  const a = blockOf(r.startContainer), b = blockOf(r.endContainer);
  if (!a || !b) return { sel: null };
  if (a !== b) return { sel: null, reason: "oneBlock" };
  const pre = document.createRange();
  pre.selectNodeContents(a);
  pre.setEnd(r.startContainer, r.startOffset);
  const full = a.textContent ?? "";
  let start = pre.toString().length, end = start + r.toString().length;
  while (start < end && /\s/.test(full[start])) start++;
  while (end > start && /\s/.test(full[end - 1])) end--;
  if (end <= start) return { sel: null };
  const rect = r.getBoundingClientRect();
  return { sel: { blockId: a.dataset.blockId!, start, end, text: full.slice(start, end), top: rect.top + window.scrollY, left: rect.left + window.scrollX + rect.width / 2 } };
}

export function HighlightsProvider({ slug, locale, lang, onRequestLang, children }: { slug?: string; locale: Locale; lang: Locale; onRequestLang?: (l: Locale) => void; children: React.ReactNode }) {
  const s = getLS(locale);
  const [status, setStatus] = useState<Status>("loading");
  const [highlights, setHighlights] = useState<HighlightView[]>([]);
  const [unmatched, setUnmatched] = useState<Set<string>>(new Set());
  const [paintSupported, setPaintSupported] = useState(true);
  const [sel, setSel] = useState<Sel | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const ranges = useRef(new Map<string, Range[]>());
  const lastSel = useRef<Sel | null>(null);

  useEffect(() => {
    if (!slug) return;
    let live = true;
    getMyArticleHighlights({ slug }).then((r) => {
      if (!live) return;
      if (r.ok) { setHighlights(r.highlights); setStatus("ready"); } else setStatus(r.code === "SIGN_IN_REQUIRED" ? "guest" : "ready");
    }).catch(() => live && setStatus("ready"));
    return () => { live = false; };
  }, [slug]);

  // Track the selection (kept while focus moves to a toolbar/action button).
  useEffect(() => {
    let t = 0;
    const on = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        const { sel: n } = readSelection();
        if (n) { lastSel.current = n; setSel(n); return; }
        const cur = window.getSelection();
        const inRoot = cur && cur.rangeCount > 0 && document.querySelector(ROOT)?.contains(cur.anchorNode);
        if (inRoot) { lastSel.current = null; setSel(null); }
      }, 120);
    };
    document.addEventListener("selectionchange", on);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { lastSel.current = null; setSel(null); } };
    document.addEventListener("keydown", esc);
    return () => { window.clearTimeout(t); document.removeEventListener("selectionchange", on); document.removeEventListener("keydown", esc); };
  }, []);

  const captureSelection = useCallback((): Sel | null => {
    const { sel: n, reason } = readSelection();
    if (n) return n;
    if (reason === "oneBlock") { toast.error(s.oneBlock); return null; }
    return lastSel.current;
  }, [s]);
  const clearSelection = useCallback(() => { lastSel.current = null; setSel(null); window.getSelection()?.removeAllRanges(); }, []);

  const guestToast = useCallback(() => toast(s.guestToolbar), [s]);
  const handleErr = useCallback((code: string) => toast.error(code === "RATE_LIMITED" ? s.rateLimited : code === "LIMIT" ? s.limit : s.failed), [s]);

  const highlightSelection = useCallback(async (color = "amber", note?: string) => {
    if (!slug) return false;
    if (status === "guest") { guestToast(); return false; }
    const c = captureSelection();
    if (!c) { toast(s.selectFirst); return false; }
    if (c.text.length > LIMITS.text) { toast.error(s.tooLong); return false; }
    try {
      const r = await addHighlight({ slug, lang, text: c.text, blockId: c.blockId, startOffset: c.start, endOffset: c.end, color, note: note?.trim() || null });
      if (!r.ok) { if (r.code === "SIGN_IN_REQUIRED") { setStatus("guest"); guestToast(); } else handleErr(r.code); return false; }
      setHighlights((h) => [...h, r.highlight]);
      toast.success(note ? s.noteSaved : s.highlighted);
      clearSelection();
      return true;
    } catch { toast.error(s.failed); return false; }
  }, [slug, status, lang, captureSelection, clearSelection, guestToast, handleErr, s]);

  const saveNote = useCallback(async (id: string, note: string) => {
    try {
      const r = await editHighlight({ id, note: note.trim() || null });
      if (!r.ok) { handleErr(r.code); return false; }
      setHighlights((h) => h.map((x) => (x.id === id ? { ...x, note: note.trim() || null } : x)));
      toast.success(s.noteSaved);
      return true;
    } catch { toast.error(s.failed); return false; }
  }, [handleErr, s]);
  const setColor = useCallback(async (id: string, color: string) => {
    try {
      const r = await editHighlight({ id, color });
      if (r.ok) setHighlights((h) => h.map((x) => (x.id === id ? { ...x, color } : x))); else handleErr(r.code);
    } catch { toast.error(s.failed); }
  }, [handleErr, s]);
  const remove = useCallback(async (id: string) => {
    try {
      const r = await removeHighlight({ id });
      if (r.ok) setHighlights((h) => h.filter((x) => x.id !== id)); else handleErr(r.code);
    } catch { toast.error(s.failed); }
  }, [handleErr, s]);

  const flash = useCallback((rs: Range[]) => {
    if (!supportsPaint()) return;
    const h = new Highlight(...rs);
    CSS.highlights.set("user-hl-flash", h);
    window.setTimeout(() => CSS.highlights.delete("user-hl-flash"), 1800);
  }, []);

  const jumpTo = useCallback((id: string) => {
    const h = highlights.find((x) => x.id === id);
    if (!h) return;
    if (h.lang !== lang) onRequestLang?.(h.lang);
    setPanelOpen(false);
    window.setTimeout(() => {
      const rs = ranges.current.get(id);
      const el = rs?.[0]?.startContainer ? blockOf(rs[0].startContainer) : h.blockId ? document.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(h.blockId)}"]`) : null;
      if (!el) { toast(s.passageChanged); return; }
      el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      if (rs) flash(rs);
    }, 250);
  }, [highlights, lang, onRequestLang, flash, s]);

  // Paint highlights with the CSS Custom Highlight API (no DOM mutation, so React-owned text nodes stay untouched).
  useEffect(() => {
    setPaintSupported(supportsPaint());
    if (!supportsPaint()) return;
    const paint = () => {
      const byColor = new Map<string, Range[]>();
      const miss = new Set<string>();
      ranges.current = new Map();
      for (const h of highlights) {
        if (h.lang !== lang) continue;
        const block = h.blockId ? document.querySelector<HTMLElement>(`${ROOT} [data-block-id="${CSS.escape(h.blockId)}"]`) : null;
        const a = block ? resolveAnchor(block.textContent ?? "", h) : null;
        if (!block || !a) { miss.add(h.id); continue; }
        const nodes = textNodes(block);
        const rs: Range[] = [];
        for (const seg of segmentsFor(nodes.map((n) => n.length), a.start, a.end)) {
          const r = document.createRange();
          r.setStart(nodes[seg.node], seg.from);
          r.setEnd(nodes[seg.node], seg.to);
          rs.push(r);
        }
        ranges.current.set(h.id, rs);
        const key = COLORS[h.color] ? h.color : "amber";
        byColor.set(key, [...(byColor.get(key) ?? []), ...rs]);
      }
      for (const c of Object.keys(COLORS)) {
        const rs = byColor.get(c);
        if (rs?.length) CSS.highlights.set(`user-hl-${c}`, new Highlight(...rs)); else CSS.highlights.delete(`user-hl-${c}`);
      }
      setUnmatched((p) => (p.size === miss.size && [...miss].every((x) => p.has(x)) ? p : miss));
    };
    paint();
    const t = window.setTimeout(paint, 400); // late layout / hydration of inline parts
    return () => { window.clearTimeout(t); for (const c of Object.keys(COLORS)) CSS.highlights.delete(`user-hl-${c}`); };
  }, [highlights, lang]);

  // Click on a highlighted passage opens the notes panel at that entry.
  useEffect(() => {
    const root = document.querySelector(ROOT);
    if (!root || !supportsPaint()) return;
    const click = (e: Event) => {
      const me = e as MouseEvent;
      if (!window.getSelection()?.isCollapsed) return;
      const d = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
      const pos = d.caretPositionFromPoint?.(me.clientX, me.clientY);
      const node = pos?.offsetNode ?? d.caretRangeFromPoint?.(me.clientX, me.clientY)?.startContainer;
      const off = pos?.offset ?? d.caretRangeFromPoint?.(me.clientX, me.clientY)?.startOffset;
      if (!node || off == null) return;
      for (const [id, rs] of ranges.current) {
        if (rs.some((r) => { try { return r.isPointInRange(node, off); } catch { return false; } })) { setFocusId(id); setPanelOpen(true); return; }
      }
    };
    root.addEventListener("click", click);
    return () => root.removeEventListener("click", click);
  }, [highlights]);

  // ?h=<id> deep link from the library: jump once highlights are loaded.
  const jumped = useRef(false);
  useEffect(() => {
    if (jumped.current || status !== "ready") return;
    const id = new URLSearchParams(window.location.search).get("h");
    if (!id || !highlights.some((x) => x.id === id)) return;
    jumped.current = true;
    jumpTo(id);
  }, [status, highlights, jumpTo]);

  const value = useMemo<Ctx>(() => ({
    s, slug: slug ?? "", lang, status, highlights, unmatched, paintSupported, sel, captureSelection, clearSelection, panelOpen, setPanelOpen, focusId,
    composerOpen, setComposerOpen, highlightSelection, saveNote, setColor, remove, jumpTo,
  }), [s, slug, lang, status, highlights, unmatched, paintSupported, sel, captureSelection, clearSelection, panelOpen, focusId, composerOpen, highlightSelection, saveNote, setColor, remove, jumpTo]);

  const css = Object.entries(COLORS).map(([k, rgb]) => `::highlight(user-hl-${k}){background-color:rgba(${rgb},.42);color:inherit}`).join("") + "::highlight(user-hl-flash){background-color:rgba(255,200,60,.85);color:inherit}";
  return (
    <HCtx.Provider value={value}>
      <style>{css}</style>
      {children}
    </HCtx.Provider>
  );
}
