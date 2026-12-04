"use client";
import { Plus, Trash2 } from "lucide-react";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { QURAN_REF } from "@/lib/blocks";
import { emptyL10n } from "@/lib/blocks";
import type { Block } from "@/lib/content/types";
import { ArabicField, L10nField } from "./l10n-field";
import { useEditor } from "./editor-types";

type P<T extends Block["type"]> = { block: Extract<Block, { type: T }>; onChange: (b: Block) => void };

export function PlainInput({ label, value, onChange, hint, error, placeholder, dir }: { label: string; value: string; onChange: (v: string) => void; hint?: string; error?: string; placeholder?: string; dir?: "rtl" }) {
  const { lock } = useEditor();
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold">
      {label}
      <Input value={value} disabled={lock.ml} dir={dir} placeholder={placeholder} aria-invalid={!!error} onChange={(e) => onChange(e.target.value)} />
      {error ? <span role="alert" className="text-xs text-[#9B2C1F]">{error}</span> : hint && <span className="text-xs font-normal text-brown-600">{hint}</span>}
    </label>
  );
}

export function HeadingFields({ block, onChange }: P<"heading">) {
  const { lock } = useEditor();
  return (
    <div className="flex flex-col gap-3">
      <label className="flex w-40 flex-col gap-1 text-sm font-semibold">Level
        <Select value={block.level} disabled={lock.ml} onChange={(e) => onChange({ ...block, level: Number(e.target.value) === 3 ? 3 : 2 })}>
          <option value={2}>Heading 2</option><option value={3}>Heading 3</option>
        </Select>
      </label>
      <L10nField label="Heading text" value={block.text} onChange={(text) => onChange({ ...block, text })} single formatting={false} />
    </div>
  );
}

export const ParagraphFields = ({ block, onChange }: P<"paragraph">) => <L10nField label="Paragraph" value={block.text} onChange={(text) => onChange({ ...block, text })} rows={5} />;

export function ListFields({ block, onChange }: P<"list">) {
  const { lock } = useEditor();
  return (
    <div className="flex flex-col gap-3">
      <label className="flex w-48 flex-col gap-1 text-sm font-semibold">List type
        <Select value={block.ordered ? "o" : "u"} disabled={lock.ml} onChange={(e) => onChange({ ...block, ordered: e.target.value === "o" })}>
          <option value="u">Bulleted</option><option value="o">Numbered</option>
        </Select>
      </label>
      {block.items.map((it, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="min-w-0 flex-1"><L10nField label={`Item ${i + 1}`} value={it} rows={2} onChange={(v) => onChange({ ...block, items: block.items.map((x, j) => (j === i ? v : x)) })} /></div>
          <Button type="button" variant="ghost" size="icon" aria-label={`Remove item ${i + 1}`} disabled={lock.structure || block.items.length <= 1} onClick={() => onChange({ ...block, items: block.items.filter((_, j) => j !== i) })}><Trash2 size={16} aria-hidden /></Button>
        </div>
      ))}
      <div><Button type="button" variant="ghost" size="sm" disabled={lock.structure || block.items.length >= 100} onClick={() => onChange({ ...block, items: [...block.items, emptyL10n()] })}><Plus size={14} aria-hidden />Add item</Button></div>
    </div>
  );
}

export function QuoteFields({ block, onChange }: P<"quote">) {
  return (
    <div className="flex flex-col gap-3">
      <L10nField label="Quote" value={block.text} onChange={(text) => onChange({ ...block, text })} rows={3} />
      <PlainInput label="Source / attribution (optional)" value={block.cite ?? ""} onChange={(cite) => onChange({ ...block, cite: cite || undefined })} />
    </div>
  );
}

export function QuranFields({ block, onChange }: P<"quran">) {
  const refBad = block.ref !== "" && !QURAN_REF.test(block.ref);
  return (
    <div className="flex flex-col gap-3">
      <ArabicField label="Arabic text" value={block.arabic} onChange={(arabic) => onChange({ ...block, arabic })} required />
      <L10nField label="Translation" value={block.translation} onChange={(translation) => onChange({ ...block, translation })} rows={3} />
      <PlainInput label="Reference (surah:ayah)" value={block.ref} placeholder="2:255" error={refBad ? "Use the format 2:255 (or 2:255-257)." : undefined}
        hint="Verify against the mushaf — the CMS does not check the verse." onChange={(ref) => onChange({ ...block, ref })} />
    </div>
  );
}

export function HadithFields({ block, onChange }: P<"hadith">) {
  return (
    <div className="flex flex-col gap-3">
      <ArabicField label="Arabic text (optional)" value={block.arabic ?? ""} onChange={(arabic) => onChange({ ...block, arabic: arabic || undefined })} />
      <L10nField label="Translation" value={block.translation} onChange={(translation) => onChange({ ...block, translation })} rows={3} />
      <PlainInput label="Collection and number" value={block.ref} placeholder="Sahih al-Bukhari 1" hint="Free text. Verify against the printed collection." onChange={(ref) => onChange({ ...block, ref })} />
    </div>
  );
}

export function TableFields({ block, onChange }: P<"table">) {
  const { lock } = useEditor();
  const cols = block.rows[0]?.length ?? 1;
  const setCell = (r: number, c: number, v: { ml: string; en: string }) => onChange({ ...block, rows: block.rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) });
  const cell = (r: number, c: number) => {
    const v = block.rows[r][c];
    return (
      <td key={c} className="min-w-[180px] border border-cream-300 p-1.5 align-top">
        <Input lang="ml" aria-label={`Row ${r + 1} column ${c + 1} Malayalam`} placeholder="മലയാളം" value={v.ml} disabled={lock.ml} maxLength={500} onChange={(e) => setCell(r, c, { ...v, ml: e.target.value })} className="mb-1 min-h-10" />
        <Input lang="en" aria-label={`Row ${r + 1} column ${c + 1} English`} placeholder="English" value={v.en} disabled={lock.en} maxLength={500} onChange={(e) => setCell(r, c, { ...v, en: e.target.value })} className="min-h-10" />
      </td>
    );
  };
  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-5" checked={block.header} disabled={lock.ml} onChange={(e) => onChange({ ...block, header: e.target.checked })} />First row is a header
      </label>
      <div className="overflow-x-auto"><table className="border-collapse"><tbody>
        {block.rows.map((row, r) => <tr key={r}>{row.map((_, c) => cell(r, c))}</tr>)}
      </tbody></table></div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="ghost" size="sm" disabled={lock.structure || block.rows.length >= 50} onClick={() => onChange({ ...block, rows: [...block.rows, Array.from({ length: cols }, emptyL10n)] })}>Add row</Button>
        <Button type="button" variant="ghost" size="sm" disabled={lock.structure || block.rows.length <= 1} onClick={() => onChange({ ...block, rows: block.rows.slice(0, -1) })}>Remove last row</Button>
        <Button type="button" variant="ghost" size="sm" disabled={lock.structure || cols >= 10} onClick={() => onChange({ ...block, rows: block.rows.map((r) => [...r, emptyL10n()]) })}>Add column</Button>
        <Button type="button" variant="ghost" size="sm" disabled={lock.structure || cols <= 1} onClick={() => onChange({ ...block, rows: block.rows.map((r) => r.slice(0, -1)) })}>Remove last column</Button>
      </div>
    </div>
  );
}
