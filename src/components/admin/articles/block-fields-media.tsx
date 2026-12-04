"use client";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { youtubeId } from "@/lib/blocks";
import type { Block, ImageRef } from "@/lib/content/types";
import type { LookupItem } from "@/server/cms/articles";
import { L10nField } from "./l10n-field";
import { LookupPicker } from "./lookup-picker";
import { PlainInput } from "./block-fields";
import { useEditor } from "./editor-types";

type P<T extends Block["type"]> = { block: Extract<Block, { type: T }>; onChange: (b: Block) => void };

function ImageEditor({ img, onChange, onRemove }: { img: ImageRef; onChange: (i: ImageRef) => void; onRemove?: () => void }) {
  const { lock } = useEditor();
  const pick = (m: LookupItem) => onChange({ ...img, mediaId: m.id, url: m.url ?? "", credit: m.credit ?? img.credit, caption: { ml: img.caption.ml || m.captionMl || "", en: img.caption.en || m.captionEn || "" } });
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-cream-300 p-3">
      <div className="flex items-start gap-3">
        {img.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin preview of a media-library URL
          <img src={img.url} alt={img.alt.en || img.alt.ml || "Selected image"} className="size-24 rounded-lg border border-cream-300 object-cover" />
        ) : <div className="grid size-24 place-items-center rounded-lg border border-dashed border-cream-400 text-xs text-brown-600">No image</div>}
        <div className="min-w-0 flex-1"><LookupPicker kind="image" label="Pick from media library" disabled={lock.ml} onPick={pick} /></div>
        {onRemove && <Button type="button" variant="ghost" size="icon" aria-label="Remove image" disabled={lock.structure} onClick={onRemove}><Trash2 size={16} aria-hidden /></Button>}
      </div>
      <L10nField label="Alt text (describes the image)" value={img.alt} onChange={(alt) => onChange({ ...img, alt })} single formatting={false} short />
      <L10nField label="Caption" value={img.caption} onChange={(caption) => onChange({ ...img, caption })} single short />
      <PlainInput label="Credit (required for licensing)" value={img.credit ?? ""} onChange={(credit) => onChange({ ...img, credit: credit || undefined })} />
    </div>
  );
}

export function ImageFields({ block, onChange }: P<"image">) {
  return <ImageEditor img={block} onChange={(i) => onChange({ ...block, ...i })} />;
}

export function GalleryFields({ block, onChange }: P<"gallery">) {
  const { lock } = useEditor();
  const blank: ImageRef = { url: "", alt: { ml: "", en: "" }, caption: { ml: "", en: "" } };
  return (
    <div className="flex flex-col gap-3">
      {block.images.length === 0 && <p className="text-sm text-brown-600">No images yet.</p>}
      {block.images.map((im, i) => (
        <ImageEditor key={i} img={im} onChange={(v) => onChange({ ...block, images: block.images.map((x, j) => (j === i ? v : x)) })} onRemove={() => onChange({ ...block, images: block.images.filter((_, j) => j !== i) })} />
      ))}
      <div><Button type="button" variant="ghost" size="sm" disabled={lock.structure || block.images.length >= 30} onClick={() => onChange({ ...block, images: [...block.images, blank] })}>Add image</Button></div>
    </div>
  );
}

export function MediaFields({ block, onChange }: { block: Extract<Block, { type: "audio" | "video" }>; onChange: (b: Block) => void }) {
  const { lock } = useEditor();
  const yt = block.source === "youtube";
  const bad = yt && block.url !== "" && !youtubeId(block.url);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex w-60 flex-col gap-1 text-sm font-semibold">Source
        <Select value={block.source} disabled={lock.ml} onChange={(e) => onChange({ ...block, source: e.target.value === "youtube" ? "youtube" : "media", url: "", mediaId: undefined })}>
          <option value="media">Media library file</option><option value="youtube">YouTube link</option>
        </Select>
      </label>
      {yt ? (
        <PlainInput label="YouTube URL" value={block.url} placeholder="https://www.youtube.com/watch?v=…" onChange={(url) => onChange({ ...block, url })}
          error={bad ? "Only youtube.com, youtu.be and youtube-nocookie.com links are allowed." : undefined} hint="Shown with a privacy-friendly (youtube-nocookie) embed." />
      ) : (
        <div className="flex flex-col gap-1">
          <LookupPicker kind={block.type} label={`Pick ${block.type} from media library`} disabled={lock.ml} onPick={(m) => onChange({ ...block, mediaId: m.id, url: m.url ?? "" })} />
          {block.url && <p className="break-all text-xs text-brown-600">Selected: {block.url}</p>}
        </div>
      )}
      <L10nField label="Caption" value={block.caption} onChange={(caption) => onChange({ ...block, caption })} single short />
    </div>
  );
}

export function MapFields({ block, onChange }: P<"map">) {
  const { lock } = useEditor();
  return (
    <div className="flex flex-col gap-2">
      <LookupPicker kind="map" label="Embed a historical map" disabled={lock.ml} onPick={(m) => onChange({ ...block, slug: m.slug ?? "", label: { ml: m.sub ?? m.label, en: m.label } })} />
      <p className="text-sm">{block.slug ? <>Selected map: <b>{block.label?.en || block.slug}</b> ({block.slug})</> : "No map selected yet."}</p>
    </div>
  );
}

export function TimelineFields({ block, onChange }: P<"timeline">) {
  const { lock } = useEditor();
  return (
    <div className="flex flex-col gap-2">
      <LookupPicker kind="era" label="Embed the timeline of an era" disabled={lock.ml} onPick={(m) => onChange({ ...block, eraSlug: m.slug ?? "", label: { ml: m.sub ?? m.label, en: m.label } })} />
      <p className="text-sm">{block.eraSlug ? <>Selected era: <b>{block.label?.en || block.eraSlug}</b> ({block.eraSlug})</> : "No era selected yet."}</p>
    </div>
  );
}

export function ReferenceFields({ block, onChange }: P<"reference">) {
  const { lock, addReference } = useEditor();
  return (
    <div className="flex flex-col gap-2">
      <LookupPicker kind="reference" label="Cite a source" disabled={lock.ml} onPick={(m) => { onChange({ ...block, referenceId: m.id, label: m.label }); addReference({ id: m.id, label: m.label, kind: m.kind, disputed: m.disputed, author: m.sub }); }} />
      <p className="text-sm">{block.referenceId ? <>Cites: <b>{block.label ?? block.referenceId}</b>. It is also listed in the article&apos;s sources.</> : "No source selected yet."}</p>
    </div>
  );
}

export function EntityFields({ block, onChange }: P<"entity">) {
  const { lock } = useEditor();
  return (
    <div className="flex flex-col gap-2">
      <label className="flex w-48 flex-col gap-1 text-sm font-semibold">Type
        <Select value={block.kind} disabled={lock.ml} onChange={(e) => onChange({ ...block, kind: e.target.value as "person" | "event" | "place", slug: "" })}>
          <option value="person">Person</option><option value="event">Event</option><option value="place">Place</option>
        </Select>
      </label>
      <LookupPicker kind={block.kind} label="Search and link" disabled={lock.ml} onPick={(m) => onChange({ ...block, slug: m.slug ?? "" })} />
      <p className="text-sm">{block.slug ? <>Linked: <b>{block.slug}</b></> : "Nothing linked yet. Readers see a link card to the entity page."}</p>
    </div>
  );
}
