"use client";
import * as React from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import type { Opt } from "@/server/cms/crud/types";

const iconBtn = "inline-flex size-11 items-center justify-center rounded-full text-brown hover:bg-cream-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber disabled:opacity-40";

/** Selected items as a list (optionally ordered) plus an "Add" select of the remaining options. */
export function MultiSelect({ id, value, onChange, options, ordered, excludeId, disabled }: {
  id: string; value: string[]; onChange: (v: string[]) => void; options: Opt[]; ordered?: boolean; excludeId?: string; disabled?: boolean;
}) {
  const label = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const remaining = options.filter((o) => !value.includes(o.value) && o.value !== excludeId);
  const move = (i: number, d: number) => { const a = [...value]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Selected">
          {value.map((v, i) => (
            <li key={v} className="flex items-center justify-between gap-2 rounded-xl border border-cream-300 bg-cream-100 pl-3.5">
              <span className="text-sm">{ordered && <b className="mr-2 text-brown-600">{i + 1}.</b>}{label(v)}</span>
              <span className="flex">
                {ordered && !disabled && <>
                  <button type="button" className={iconBtn} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${label(v)} up`}><ArrowUp size={16} /></button>
                  <button type="button" className={iconBtn} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${label(v)} down`}><ArrowDown size={16} /></button>
                </>}
                {!disabled && <button type="button" className={iconBtn} onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${label(v)}`}><X size={16} /></button>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <Select id={id} value="" onChange={(e) => e.target.value && onChange([...value, e.target.value])} aria-label="Add an item">
          <option value="">{remaining.length ? "Add…" : "Nothing left to add"}</option>
          {remaining.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      )}
    </div>
  );
}

export function TagsInput({ id, value, onChange, disabled }: { id: string; value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  const [draft, setDraft] = React.useState("");
  const add = () => { const t = draft.trim(); if (t && !value.includes(t)) onChange([...value, t]); setDraft(""); };
  return (
    <div className="flex flex-col gap-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Variants">
          {value.map((t) => (
            <li key={t} className="inline-flex items-center gap-1 rounded-full bg-cream-200 py-0.5 pl-3 text-sm">
              {t}
              {!disabled && <button type="button" className="inline-flex size-9 items-center justify-center rounded-full hover:bg-cream-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`}><X size={14} /></button>}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <Input id={id} value={draft} placeholder="Type a spelling and press Enter" onChange={(e) => setDraft(e.target.value)} onBlur={add}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } }} />
      )}
    </div>
  );
}
