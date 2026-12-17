"use client";
import * as React from "react";

// One open footnote at a time: opening a note tells the others to close.
const OPEN_EVENT = "book-footnote-open";
const GAP = 6, MARGIN = 12, MAX_W = 340;
const HIDE_DELAY = 180; // ms: lets the mouse cross the gap between the number and the popup

/** In-text footnote number (Word-style). Hovering with a mouse shows the footnote; moving away hides it.
 *  Click / tap also opens it and keeps it open (touch screens have no hover); click outside, another number or Escape closes it. */
export function FootnoteRef({ n, text, label }: { n: number; text?: string; label: string }) {
  const uid = React.useId();
  const [open, setOpen] = React.useState(false);
  const [pinned, setPinned] = React.useState(false); // opened by click / tap: stays until dismissed
  const [pos, setPos] = React.useState<{ left: number; top: number; width: number } | null>(null);
  const btn = React.useRef<HTMLButtonElement>(null);
  const pop = React.useRef<HTMLSpanElement>(null);
  const hideTimer = React.useRef<number | undefined>(undefined);

  // Keep the popup inside the viewport: below the number, or above it when there is no room below.
  const place = React.useCallback(() => {
    const b = btn.current, p = pop.current;
    if (!b || !p) return;
    const r = b.getBoundingClientRect();
    const width = Math.min(MAX_W, window.innerWidth - MARGIN * 2);
    const left = Math.min(Math.max(r.left + r.width / 2 - width / 2, MARGIN), window.innerWidth - MARGIN - width);
    const h = p.offsetHeight;
    const below = r.bottom + GAP + h <= window.innerHeight - MARGIN || r.top - GAP - h < MARGIN;
    setPos({ left, top: below ? r.bottom + GAP : r.top - GAP - h, width });
  }, []);

  React.useLayoutEffect(() => { if (open) place(); }, [open, place]);

  const show = React.useCallback((pin: boolean) => {
    window.clearTimeout(hideTimer.current);
    if (!open) { window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: uid })); setPos(null); setOpen(true); }
    if (pin) setPinned(true);
  }, [open, uid]);
  const hide = React.useCallback(() => { window.clearTimeout(hideTimer.current); setOpen(false); setPinned(false); }, []);

  React.useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  React.useEffect(() => {
    if (!open) return;
    const onOther = (e: Event) => { if ((e as CustomEvent<string>).detail !== uid) hide(); };
    const onDown = (e: PointerEvent) => { const t = e.target as Node; if (!pop.current?.contains(t) && !btn.current?.contains(t)) hide(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { hide(); btn.current?.focus(); } };
    const onMove = () => place();
    window.addEventListener(OPEN_EVENT, onOther);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, { passive: true, capture: true });
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener(OPEN_EVENT, onOther);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, { capture: true });
      window.removeEventListener("resize", onMove);
    };
  }, [open, uid, place, hide]);

  if (!text) return <sup className="ms-0.5 font-ui text-[0.7em] font-bold text-brown-500">{n}</sup>;

  // Hover only for a real mouse / pen; touch uses tap (a tap also fires pointerenter, which must not pin or toggle).
  const isHover = (e: React.PointerEvent) => e.pointerType === "mouse" || e.pointerType === "pen";
  const onEnter = (e: React.PointerEvent) => { if (isHover(e)) show(false); };
  const onLeave = (e: React.PointerEvent) => {
    if (!isHover(e) || pinned) return;
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(hide, HIDE_DELAY);
  };
  // Click: opens and pins; a click on an already pinned note closes it. A hover-opened note is pinned by a click.
  const onClick = () => { if (open && pinned) hide(); else show(true); };

  return (
    // Pointer handlers sit on the wrapper so the popup (a DOM child) counts as "inside": moving onto it keeps it open.
    <sup className="ms-0.5 font-ui text-[0.7em] font-bold" onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <button
        ref={btn} type="button" onClick={onClick} onFocus={() => show(false)} onBlur={(e) => { if (!pinned && !pop.current?.contains(e.relatedTarget as Node)) hide(); }}
        aria-label={label} aria-expanded={open} aria-controls={open ? uid : undefined}
        className={`rounded px-0.5 text-brown-500 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${open ? "bg-amber/25 underline" : ""}`}
      >{n}</button>
      {open && (
        <span
          ref={pop} id={uid} role="note" lang="ml"
          style={pos ? { left: pos.left, top: pos.top, width: pos.width } : { left: 0, top: 0, width: MAX_W, visibility: "hidden" }}
          className="fixed z-50 flex max-h-[60vh] gap-2 overflow-y-auto rounded-xl border border-cream-400 bg-cream-50 px-3.5 py-2.5 text-start font-ml text-[14px] font-normal leading-[1.75] text-brown shadow-[0_10px_30px_rgba(58,34,20,.22)]"
        >
          {/* Hanging indent (Word-style): the number keeps its own column, wrapped lines align with the text. */}
          <span aria-hidden className="shrink-0 font-ui font-bold text-brown-500">{n}</span>
          <span className="min-w-0 flex-1">{text}</span>
        </span>
      )}
    </sup>
  );
}
