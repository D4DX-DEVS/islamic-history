"use client";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { RELATION_KINDS } from "@/server/cms/crud/entities";
import type { Opt } from "@/server/cms/crud/types";

export type RelationRow = { toId: string; kind: string; noteMl: string; noteEn: string };

/** Editor for PersonRelation rows (father, spouse, child…). */
export function RelationsEditor({ id, value, onChange, options, excludeId, disabled }: {
  id: string; value: RelationRow[]; onChange: (v: RelationRow[]) => void; options: Opt[]; excludeId?: string; disabled?: boolean;
}) {
  const set = (i: number, patch: Partial<RelationRow>) => onChange(value.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <div className="flex flex-col gap-3" id={id}>
      {value.length === 0 && <p className="text-sm text-brown-600">No relations yet.</p>}
      {value.map((r, i) => (
        <div key={i} className="grid gap-2 rounded-xl border border-cream-300 bg-cream-100 p-3 md:grid-cols-[1fr_9rem_1fr_1fr_auto]">
          <Select aria-label="Person" value={r.toId} onChange={(e) => set(i, { toId: e.target.value })}>
            <option value="">Choose a person…</option>
            {options.filter((o) => o.value !== excludeId).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
          <Select aria-label="Relation kind" value={r.kind} onChange={(e) => set(i, { kind: e.target.value })}>
            {RELATION_KINDS.map((k) => <option key={k} value={k}>{k.charAt(0) + k.slice(1).toLowerCase()}</option>)}
          </Select>
          <Input aria-label="Note (Malayalam)" lang="ml" className="font-ml" placeholder="Note (ml)" value={r.noteMl ?? ""} onChange={(e) => set(i, { noteMl: e.target.value })} />
          <Input aria-label="Note (English)" placeholder="Note (en)" value={r.noteEn ?? ""} onChange={(e) => set(i, { noteEn: e.target.value })} />
          {!disabled && <Button type="button" variant="ghost" size="icon" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label="Remove relation"><Trash2 size={16} /></Button>}
        </div>
      ))}
      {!disabled && <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => onChange([...value, { toId: "", kind: "FATHER", noteMl: "", noteEn: "" }])}><Plus size={16} />Add relation</Button>}
    </div>
  );
}
