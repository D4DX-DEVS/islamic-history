"use client";
import { useTransition } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { TRANSLATION_LABEL } from "@/i18n/strings-admin-articles";
import { isSafeUrl, youtubeId } from "@/lib/blocks";
import { setTranslationStatusAction } from "@/server/actions/cms-articles";
import type { TranslationStatus } from "@prisma/client";
import { LookupPicker } from "./lookup-picker";
import { useEditor, type EraOpt, type Item, type Links, type Meta } from "./editor-types";

const lab = "flex flex-col gap-1 text-sm font-semibold";

function Chips({ items, onRemove, disabled, empty }: { items: Item[]; onRemove: (id: string) => void; disabled: boolean; empty: string }) {
  if (items.length === 0) return <p className="text-xs text-brown-600">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((it) => (
        <li key={it.id} className="inline-flex items-center gap-1 rounded-full bg-cream-100 py-0.5 ps-3 text-xs font-semibold">
          {it.label}{it.kind && <Badge tone="info" className="px-2 py-0">{it.kind}</Badge>}{it.disputed && <Badge tone="danger" className="px-2 py-0">disputed</Badge>}
          <button type="button" disabled={disabled} onClick={() => onRemove(it.id)} aria-label={`Remove ${it.label}`} className="grid size-8 place-items-center rounded-full hover:bg-cream-300 disabled:opacity-40"><X size={13} aria-hidden /></button>
        </li>
      ))}
    </ul>
  );
}

export function MetadataPanel({ articleId, meta, onMeta, eras, autoMinutes, enStatus, onEnStatus }: {
  articleId: string; meta: Meta; onMeta: (p: Partial<Meta>) => void; eras: EraOpt[]; autoMinutes: number; enStatus: TranslationStatus; onEnStatus: (s: TranslationStatus) => void;
}) {
  const { lock } = useEditor();
  const [pending, start] = useTransition();
  const topics = eras.find((e) => e.id === meta.eraId)?.topics ?? [];
  const videoBad = meta.videoUrl !== "" && (!isSafeUrl(meta.videoUrl) || (/youtu/i.test(meta.videoUrl) && !youtubeId(meta.videoUrl)));
  const setStatus = (s: TranslationStatus) => start(async () => {
    const r = await setTranslationStatusAction({ articleId, status: s });
    if (r.ok) { onEnStatus(s); toast.success(`English translation: ${TRANSLATION_LABEL[s]}`); } else toast.error(r.error);
  });

  return (
    <div className="flex flex-col gap-4">
      <label className={lab}>Era
        <Select value={meta.eraId} disabled={lock.meta} onChange={(e) => onMeta({ eraId: e.target.value, topicId: null })}>{eras.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</Select>
      </label>
      <label className={lab}>Topic
        <Select value={meta.topicId ?? ""} disabled={lock.meta} onChange={(e) => onMeta({ topicId: e.target.value || null })}><option value="">No topic</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
      </label>
      <label className={lab}>Sort order within era
        <Input type="number" min={0} max={100000} value={meta.sortOrder} disabled={lock.meta} onChange={(e) => onMeta({ sortOrder: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
      </label>
      <div className="flex flex-col gap-1">
        <label className={lab}>Reading time (minutes)
          <Input type="number" min={1} max={240} value={meta.readingAuto ? autoMinutes : meta.readingMinutes} disabled={lock.meta || meta.readingAuto} onChange={(e) => onMeta({ readingMinutes: Math.min(240, Math.max(1, Math.floor(Number(e.target.value) || 1))) })} />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={meta.readingAuto} disabled={lock.meta} onChange={(e) => onMeta({ readingAuto: e.target.checked, readingMinutes: autoMinutes })} />
          Estimate from word count ({autoMinutes} min)
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Cover image</span>
        {meta.cover ? (
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of a media-library URL */}
            <img src={meta.cover.url} alt="Selected cover" className="size-16 rounded-lg border border-cream-300 object-cover" />
            <Button type="button" variant="ghost" size="sm" disabled={lock.meta} onClick={() => onMeta({ cover: null })}>Remove</Button>
          </div>
        ) : null}
        <LookupPicker kind="image" label="Choose cover from media library" disabled={lock.meta} onPick={(m) => onMeta({ cover: { id: m.id, url: m.url ?? "" } })} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">Narration audio</span>
        {meta.audio && <p className="flex items-center gap-2 break-all text-xs">{meta.audio.url}<Button type="button" variant="ghost" size="sm" disabled={lock.meta} onClick={() => onMeta({ audio: null })}>Remove</Button></p>}
        <LookupPicker kind="audio" label="Choose audio from media library" disabled={lock.meta} onPick={(m) => onMeta({ audio: { id: m.id, url: m.url ?? "" } })} />
      </div>
      <label className={lab}>Video URL (YouTube or media link)
        <Input value={meta.videoUrl} disabled={lock.meta} aria-invalid={videoBad} placeholder="https://www.youtube.com/watch?v=…" onChange={(e) => onMeta({ videoUrl: e.target.value.trim() })} />
        {videoBad && <span role="alert" className="text-xs text-[#9B2C1F]">Use an https link; YouTube links must be on youtube.com, youtu.be or youtube-nocookie.com.</span>}
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="size-5" checked={meta.dailyStory} disabled={lock.meta} onChange={(e) => onMeta({ dailyStory: e.target.checked })} />Eligible as daily story
      </label>
      <label className={lab}>Featured on
        <Input type="date" value={meta.featuredOn} disabled={lock.meta} onChange={(e) => onMeta({ featuredOn: e.target.value })} />
      </label>

      <div className="flex flex-col gap-1 border-t border-cream-300 pt-3">
        <span className="text-sm font-semibold">English translation status</span>
        <Select aria-label="English translation status" value={enStatus} disabled={pending || lock.en} onChange={(e) => setStatus(e.target.value as TranslationStatus)}>
          {Object.entries(TRANSLATION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <p className="text-xs text-brown-600">Saved immediately.</p>
      </div>
    </div>
  );
}

const SECTIONS: { key: keyof Links; label: string; kind: "reference" | "person" | "event" | "place" | "glossary"; empty: string }[] = [
  { key: "references", label: "Sources (references)", kind: "reference", empty: "No sources yet. At least one is required before a reviewer can approve." },
  { key: "people", label: "Linked people", kind: "person", empty: "None" },
  { key: "events", label: "Linked events", kind: "event", empty: "None" },
  { key: "places", label: "Linked places", kind: "place", empty: "None" },
  { key: "glossary", label: "Glossary terms", kind: "glossary", empty: "None" },
];

export function LinksPanel({ links, onLinks }: { links: Links; onLinks: (l: Links) => void }) {
  const { lock } = useEditor();
  const move = (i: number, d: -1 | 1) => { const n = [...links.references]; [n[i], n[i + d]] = [n[i + d], n[i]]; onLinks({ ...links, references: n }); };
  return (
    <div className="flex flex-col gap-5">
      {SECTIONS.map((s) => (
        <div key={s.key} className="flex flex-col gap-2">
          <h3 className="text-sm font-bold text-brown">{s.label}</h3>
          {s.key === "references" ? (
            <ol className="flex flex-col gap-1.5">
              {links.references.length === 0 && <li className="text-xs text-brown-600">{s.empty}</li>}
              {links.references.map((r, i) => (
                <li key={r.id} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-cream-100 px-3 py-1.5 text-xs font-semibold">
                  <span>{i + 1}. {r.label}{r.author ? ` — ${r.author}` : ""}</span>
                  {r.kind && <Badge tone="info" className="px-2 py-0">{r.kind}</Badge>}{r.disputed && <Badge tone="danger" className="px-2 py-0">disputed</Badge>}
                  <span className="ms-auto flex">
                    <button type="button" aria-label="Move up" disabled={lock.meta || i === 0} onClick={() => move(i, -1)} className="size-9 rounded hover:bg-cream-300 disabled:opacity-40">↑</button>
                    <button type="button" aria-label="Move down" disabled={lock.meta || i === links.references.length - 1} onClick={() => move(i, 1)} className="size-9 rounded hover:bg-cream-300 disabled:opacity-40">↓</button>
                    <button type="button" aria-label={`Remove ${r.label}`} disabled={lock.meta} onClick={() => onLinks({ ...links, references: links.references.filter((x) => x.id !== r.id) })} className="size-9 rounded hover:bg-cream-300 disabled:opacity-40">×</button>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <Chips items={links[s.key]} empty={s.empty} disabled={lock.meta} onRemove={(id) => onLinks({ ...links, [s.key]: links[s.key].filter((x) => x.id !== id) })} />
          )}
          <LookupPicker kind={s.kind} label={`Add ${s.label.toLowerCase()}`} disabled={lock.meta}
            onPick={(m) => { if (links[s.key].some((x) => x.id === m.id)) return; onLinks({ ...links, [s.key]: [...links[s.key], { id: m.id, slug: m.slug, label: m.label, kind: m.kind, disputed: m.disputed, author: m.sub }] }); }} />
        </div>
      ))}
    </div>
  );
}
