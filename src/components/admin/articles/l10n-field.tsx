"use client";
import { useRef } from "react";
import { Bold, Italic, Link2 } from "lucide-react";
import { Input, Textarea } from "@/components/ui/input";
import { useEditor } from "./editor-types";
import type { L10n } from "@/lib/content/types";

type Wrap = "bold" | "italic" | "link";

/** Wrap the selection with **bold**, *italic* or [text](url). Rendering is safe: the reader never uses innerHTML. */
export function applyWrap(value: string, start: number, end: number, kind: Wrap, url = ""): { value: string; start: number; end: number } {
  const sel = value.slice(start, end) || (kind === "link" ? "link text" : "text");
  const [pre, post] = kind === "bold" ? ["**", "**"] : kind === "italic" ? ["*", "*"] : ["[", `](${url})`];
  const out = value.slice(0, start) + pre + sel + post + value.slice(end);
  return { value: out, start: start + pre.length, end: start + pre.length + sel.length };
}

function Toolbar({ target, disabled, onChange }: { target: React.RefObject<HTMLTextAreaElement | HTMLInputElement | null>; disabled: boolean; onChange: (v: string) => void }) {
  const run = (kind: Wrap) => {
    const el = target.current;
    if (!el) return;
    let url = "";
    if (kind === "link") {
      url = window.prompt("Link address (https://… or /path)", "https://") ?? "";
      if (!url) return;
    }
    const r = applyWrap(el.value, el.selectionStart ?? 0, el.selectionEnd ?? 0, kind, url);
    onChange(r.value);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r.start, r.end); });
  };
  const btn = "grid size-9 place-items-center rounded-lg border border-cream-400 bg-cream-50 text-brown hover:bg-cream-200 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";
  return (
    <div className="mb-1 flex gap-1" role="toolbar" aria-label="Inline formatting">
      <button type="button" className={btn} disabled={disabled} onClick={() => run("bold")} aria-label="Bold" title="Bold **text**"><Bold size={15} aria-hidden /></button>
      <button type="button" className={btn} disabled={disabled} onClick={() => run("italic")} aria-label="Italic" title="Italic *text*"><Italic size={15} aria-hidden /></button>
      <button type="button" className={btn} disabled={disabled} onClick={() => run("link")} aria-label="Link" title="Link [text](url)"><Link2 size={15} aria-hidden /></button>
    </div>
  );
}

/** Malayalam and English side by side (ML first). Locks follow the editor context (translators: ML read-only). */
export function L10nField({ label, value, onChange, rows = 3, single = false, formatting = true, short = false }: {
  label: string; value: L10n; onChange: (v: L10n) => void; rows?: number; single?: boolean; formatting?: boolean; short?: boolean;
}) {
  const { lock } = useEditor();
  const mlRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);
  const enRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);
  const cell = (lang: "ml" | "en", ref: typeof mlRef) => {
    const locked = lock[lang];
    const common = {
      ref: ref as never, value: value[lang], disabled: locked, lang, "aria-label": `${label} (${lang === "ml" ? "Malayalam" : "English"})`,
      onChange: (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) => onChange({ ...value, [lang]: e.target.value }),
      maxLength: short ? 500 : 20000,
    };
    return (
      <div className="min-w-0">
        <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-brown-600">{lang === "ml" ? "Malayalam" : "English"}{locked && " · read-only"}</span>
        {formatting && <Toolbar target={ref} disabled={locked} onChange={(v) => onChange({ ...value, [lang]: v })} />}
        {single ? <Input {...common} /> : <Textarea rows={rows} {...common} />}
      </div>
    );
  };
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="grid gap-3 md:grid-cols-2">{cell("ml", mlRef)}{cell("en", enRef)}</div>
    </fieldset>
  );
}

/** Arabic text: RTL, Amiri. Always edited by editors only (translators never change Arabic). */
export function ArabicField({ label, value, onChange, required = false }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  const { lock } = useEditor();
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold">
      {label}{required && " *"}{lock.ml && <span className="text-xs font-normal text-brown-600">read-only</span>}
      <Textarea dir="rtl" lang="ar" rows={3} value={value} disabled={lock.ml} onChange={(e) => onChange(e.target.value)} maxLength={5000} className="font-ar text-xl leading-loose" />
    </label>
  );
}
