"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Copy, MessageSquarePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BLOCK_TYPES, duplicateBlock, makeBlock, type BlockType } from "@/lib/blocks";
import type { Block } from "@/lib/content/types";
import { BLOCK_LABEL } from "@/i18n/strings-admin-articles";
import { HadithFields, HeadingFields, ListFields, ParagraphFields, QuoteFields, QuranFields, TableFields } from "./block-fields";
import { EntityFields, GalleryFields, ImageFields, MapFields, MediaFields, ReferenceFields, TimelineFields } from "./block-fields-media";
import { useEditor } from "./editor-types";

function Fields({ block, onChange }: { block: Block; onChange: (b: Block) => void }) {
  switch (block.type) {
    case "heading": return <HeadingFields block={block} onChange={onChange} />;
    case "paragraph": return <ParagraphFields block={block} onChange={onChange} />;
    case "list": return <ListFields block={block} onChange={onChange} />;
    case "quote": return <QuoteFields block={block} onChange={onChange} />;
    case "quran": return <QuranFields block={block} onChange={onChange} />;
    case "hadith": return <HadithFields block={block} onChange={onChange} />;
    case "table": return <TableFields block={block} onChange={onChange} />;
    case "image": return <ImageFields block={block} onChange={onChange} />;
    case "gallery": return <GalleryFields block={block} onChange={onChange} />;
    case "audio": case "video": return <MediaFields block={block} onChange={onChange} />;
    case "map": return <MapFields block={block} onChange={onChange} />;
    case "timeline": return <TimelineFields block={block} onChange={onChange} />;
    case "reference": return <ReferenceFields block={block} onChange={onChange} />;
    case "entity": return <EntityFields block={block} onChange={onChange} />;
  }
}

export function BlockList({ blocks, onChange, commentCounts, canComment, onComment }: {
  blocks: Block[]; onChange: (b: Block[]) => void; commentCounts: Record<string, number>; canComment: boolean; onComment: (blockId: string) => void;
}) {
  const { lock } = useEditor();
  const [toAdd, setToAdd] = useState<BlockType>("paragraph");
  const [toDelete, setToDelete] = useState<string | null>(null);
  const move = (i: number, d: -1 | 1) => { const n = [...blocks]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  const iconBtn = "min-h-11 w-11 px-0";

  return (
    <section aria-label="Article blocks" className="flex flex-col gap-4">
      {blocks.length === 0 && <p className="rounded-card border border-dashed border-cream-400 p-6 text-center text-sm text-brown-600">No content yet. Add the first block below.</p>}
      {blocks.map((b, i) => (
        <article key={b.id} id={`block-${b.id}`} aria-label={`Block ${i + 1}: ${BLOCK_LABEL[b.type]}`} className="rounded-card border border-cream-300 bg-cream-50 p-4">
          <header className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="me-auto text-sm font-bold text-brown">{i + 1}. {BLOCK_LABEL[b.type]}</span>
            {canComment && (
              <Button type="button" variant="ghost" size="sm" onClick={() => onComment(b.id)}>
                <MessageSquarePlus size={15} aria-hidden />Comment{commentCounts[b.id] ? ` (${commentCounts[b.id]})` : ""}
              </Button>
            )}
            {!lock.structure && (
              <>
                <Button type="button" variant="ghost" className={iconBtn} aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={16} aria-hidden /></Button>
                <Button type="button" variant="ghost" className={iconBtn} aria-label="Move down" disabled={i === blocks.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} aria-hidden /></Button>
                <Button type="button" variant="ghost" className={iconBtn} aria-label="Duplicate block" onClick={() => { const n = [...blocks]; n.splice(i + 1, 0, duplicateBlock(b)); onChange(n); }}><Copy size={16} aria-hidden /></Button>
                <Button type="button" variant="ghost" className={iconBtn} aria-label="Delete block" onClick={() => setToDelete(b.id)}><Trash2 size={16} aria-hidden /></Button>
              </>
            )}
          </header>
          <Fields block={b} onChange={(nb) => onChange(blocks.map((x) => (x.id === b.id ? nb : x)))} />
        </article>
      ))}

      {!lock.structure && (
        <div className="flex flex-wrap items-end gap-3 rounded-card border border-cream-300 bg-cream-100 p-4">
          <label className="flex min-w-[220px] flex-col gap-1 text-sm font-semibold">Add a block
            <Select value={toAdd} onChange={(e) => setToAdd(e.target.value as BlockType)}>
              {BLOCK_TYPES.map((t) => <option key={t} value={t}>{BLOCK_LABEL[t]}</option>)}
            </Select>
          </label>
          <Button type="button" size="sm" disabled={blocks.length >= 300} onClick={() => onChange([...blocks, makeBlock(toAdd)])}>Add block</Button>
        </div>
      )}

      <ConfirmDialog open={toDelete !== null} onOpenChange={(o) => !o && setToDelete(null)} title="Delete this block?" description="The block and everything in it is removed from this draft. You can restore an earlier version from the history."
        confirmLabel="Delete block" cancelLabel="Cancel" onConfirm={() => { onChange(blocks.filter((x) => x.id !== toDelete)); setToDelete(null); }} />
    </section>
  );
}
