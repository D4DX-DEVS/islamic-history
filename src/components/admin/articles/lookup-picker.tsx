"use client";
import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { lookupAction } from "@/server/actions/cms-articles";
import type { LookupItem, LookupKind } from "@/server/cms/articles";

/** Debounced server search (FR-84). Shows slug + name; picking calls onPick. Handles the empty media library. */
export function LookupPicker({ kind, onPick, label, placeholder, disabled }: {
  kind: LookupKind; onPick: (item: LookupItem) => void; label: string; placeholder?: string; disabled?: boolean;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<LookupItem[] | null>(null);
  const [err, setErr] = useState("");
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    let stale = false;
    const t = setTimeout(async () => {
      const r = await lookupAction({ kind, q });
      if (stale) return;
      if (r.ok) { setItems(r.items); setErr(""); } else setErr(r.error);
    }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [q, kind, open]);

  const isMedia = kind === "image" || kind === "audio" || kind === "video";
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`${listId}-in`} className="text-sm font-semibold">{label}</label>
      <Input id={`${listId}-in`} value={q} disabled={disabled} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        placeholder={placeholder ?? "Type to search…"} role="combobox" aria-expanded={open} aria-controls={listId} autoComplete="off" />
      {open && (
        <div id={listId} role="listbox" className="max-h-60 overflow-auto rounded-xl border border-cream-400 bg-cream-50 p-1 text-sm">
          {err && <p role="alert" className="p-2 text-[#9B2C1F]">{err}</p>}
          {!err && items === null && <p className="p-2 text-brown-600">Searching…</p>}
          {!err && items?.length === 0 && (
            <p className="p-2 text-brown-600">
              {isMedia && !q ? <>The media library has no {kind} files yet. <Link href="/admin/media" className="font-semibold underline">Open the media library</Link> to upload one.</> : "No results."}
            </p>
          )}
          {items?.map((it) => (
            <button key={it.id} type="button" role="option" aria-selected={false} onClick={() => { onPick(it); setOpen(false); setQ(""); }}
              className="flex min-h-11 w-full flex-col items-start justify-center rounded-lg px-3 py-1.5 text-left hover:bg-cream-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">
              <span className="font-semibold">{it.label}{it.kind && <span className="ms-2 rounded-full bg-cream-100 px-2 py-0.5 text-[11px]">{it.kind}</span>}{it.disputed && <span className="ms-2 rounded-full bg-[#F8DAD3] px-2 py-0.5 text-[11px] text-[#7A1F13]">disputed</span>}</span>
              <span className="text-xs text-brown-600">{[it.slug, it.sub].filter(Boolean).join(" · ")}</span>
            </button>
          ))}
          <button type="button" onClick={() => setOpen(false)} className="min-h-11 w-full rounded-lg px-3 text-left text-xs font-semibold text-brown-500 hover:bg-cream-200">Close results</button>
        </div>
      )}
    </div>
  );
}
