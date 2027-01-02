"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { List, Minus, Plus } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DEFAULT_SETTINGS, FONT_SIZES, fontFamilyFor, loadSettings, saveSettings } from "@/lib/reader-settings";

const BOOK_LINE_HEIGHTS = [1.75, 2, 2.3]; // 3 steps; books are set a little looser than articles

export type ReaderPlace = { number: number; label: string; name: string; href: string };
type Labels = { chapters: string; close: string; smaller: string; larger: string; size: string };

const btnBase = "inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold disabled:opacity-40";
const BTN = { bar: `${btnBase} bg-brown text-amber-soft hover:bg-brown-900`, tiles: `${btnBase} border border-cream-400 bg-cream-50 text-brown shadow-[0_1px_3px_rgba(58,34,20,.08)] hover:bg-cream-100` };

/** Bar that stays at the top while reading: every chapter of the volume one tap away, where you are, and the text size.
 *  The size is the same saved preference the article reader uses; line spacing and font follow it too. `current` 0 = introduction.
 *  `look`: "bar" is a full-width card; "tiles" is a row of light icon tiles at the far end (chapter page). */
export function ReaderBar({ title, places, current, targetId, labels, look = "bar" }: { title: string; places: ReaderPlace[]; current: number; targetId: string; labels: Labels; look?: keyof typeof BTN }) {
  const btn = BTN[look];
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const step = settings.fontStep;
  const activeRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => { setSettings(loadSettings()); }, []);
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.style.fontSize = `${FONT_SIZES[settings.fontStep]}px`;
    el.style.setProperty("--lead", String(BOOK_LINE_HEIGHTS[settings.lineStep]));
    el.style.fontFamily = settings.mlFont === "anek" ? fontFamilyFor("anek") : ""; // serif is the page's own font
  }, [settings, targetId, current]);

  const resize = (n: number) => { const next = { ...loadSettings(), fontStep: n }; setSettings(next); saveSettings(next); };
  const here = places.find((p) => p.number === current);

  return (
    <div className={`sticky z-30 flex items-center gap-2 ${look === "tiles" ? "top-0 mt-2 justify-end max-[359px]:[&_button]:px-2.5 rounded-b-2xl bg-cream py-2.5" : "top-2 mt-5 rounded-2xl border border-cream-300 bg-cream-50 p-2 shadow-[0_8px_22px_rgba(58,34,20,.12)]"}`}>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger className={btn} title={look === "tiles" ? labels.chapters : undefined}><List size={18} aria-hidden /> <span className={look === "tiles" ? "sr-only" : undefined}>{labels.chapters}</span></DialogTrigger>
        <DialogContent
          closeLabel={labels.close}
          aria-describedby={undefined}
          // Start at the chapter being read, not at the top of a long list.
          onOpenAutoFocus={(e) => { if (activeRef.current) { e.preventDefault(); activeRef.current.focus({ preventScroll: true }); activeRef.current.scrollIntoView({ block: "center" }); } }}
          className="left-0 top-0 flex h-dvh w-[88%] max-w-[380px] translate-x-0 translate-y-0 flex-col rounded-none rounded-e-2xl p-0"
        >
          <DialogTitle className="border-b border-cream-300 bg-cream-100 py-4 pe-14 ps-5 text-lg leading-snug">{title}</DialogTitle>
          <ol className="m-0 min-h-0 flex-1 list-none space-y-1 overflow-y-auto p-3">
            {places.map((p) => {
              const on = p.number === current;
              return (
                <li key={p.number}>
                  <Link
                    ref={on ? activeRef : undefined}
                    href={p.href}
                    onClick={() => setOpen(false)}
                    aria-current={on ? "page" : undefined}
                    className={`flex min-h-11 flex-col justify-center rounded-xl px-4 py-2 leading-snug ${on ? "bg-brown text-amber-soft" : "text-brown hover:bg-cream-200"}`}
                  >
                    {p.label && <span className="sr-only">{p.label}</span>}
                    <span className="font-semibold">{p.name}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </DialogContent>
      </Dialog>
      <span className={`hidden min-w-0 flex-1 truncate text-sm font-semibold text-brown-600 sm:block ${look === "tiles" ? "order-first ps-2 sm:ps-7" : ""}`}>{here?.name}</span>
      <div role="group" aria-label={labels.size} className={`flex shrink-0 items-center gap-1 ${look === "tiles" ? "max-sm:ms-auto" : "ms-auto"}`}>
        <button type="button" aria-label={labels.smaller} title={labels.smaller} disabled={step === 0} onClick={() => resize(step - 1)} className={`${btn} px-3`}><Minus size={18} aria-hidden /></button>
        <span aria-live="polite" className="min-w-9 text-center text-sm font-bold text-brown">{FONT_SIZES[step]}</span>
        <button type="button" aria-label={labels.larger} title={labels.larger} disabled={step === FONT_SIZES.length - 1} onClick={() => resize(step + 1)} className={`${btn} px-3`}><Plus size={18} aria-hidden /></button>
      </div>
    </div>
  );
}
