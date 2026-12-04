"use client";
import { useState } from "react";
import { Copy, Eye, FileAudio, FileVideo, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { MediaDialogs, type MediaItem } from "./media-dialogs";

const size = (n: number | null) => (n == null ? "" : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function Thumb({ m, className }: { m: MediaItem; className?: string }) {
  if (m.kind === "IMAGE") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={m.thumbUrl ?? m.url} alt={m.captionEn ?? ""} loading="lazy" className={cn("object-cover", className)} />;
  }
  const Icon = m.kind === "AUDIO" ? FileAudio : FileVideo;
  return <div className={cn("grid place-items-center bg-cream-200 text-brown-500", className)}><Icon size={36} aria-hidden /></div>;
}

export function MediaGrid({ items, view }: { items: MediaItem[]; view: "grid" | "list" }) {
  const [dialog, setDialog] = useState<{ mode: "preview" | "edit" | "delete"; item: MediaItem } | null>(null);
  const copy = async (m: MediaItem) => {
    try { await navigator.clipboard.writeText(`${location.origin}${m.url}`); toast.success("URL copied"); } catch { toast.error("Copy failed"); }
  };
  const actions = (m: MediaItem) => {
    const name = m.captionEn || m.captionMl || m.url;
    return (
      <div className="flex flex-wrap gap-1">
        <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Preview ${name}`} onClick={() => setDialog({ mode: "preview", item: m })}><Eye size={16} aria-hidden /></Button>
        <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Edit ${name}`} onClick={() => setDialog({ mode: "edit", item: m })}><Pencil size={16} aria-hidden /></Button>
        <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Copy URL of ${name}`} onClick={() => copy(m)}><Copy size={16} aria-hidden /></Button>
        <Button type="button" variant="ghost" className="size-11 min-h-11 text-[#9B2C1F]" aria-label={`Delete ${name}`} onClick={() => setDialog({ mode: "delete", item: m })}><Trash2 size={16} aria-hidden /></Button>
      </div>
    );
  };
  return (
    <>
      {view === "grid" ? (
        <ul className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(14rem,1fr))]">
          {items.map((m) => (
            <li key={m.id}>
              <Card className="overflow-hidden">
                <Thumb m={m} className="aspect-[4/3] w-full" />
                <div className="grid gap-1 p-3">
                  <p className="line-clamp-2 text-sm font-semibold">{m.captionEn || m.captionMl || "(no caption)"}</p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-brown-600"><Badge>{m.kind}</Badge>{size(m.sizeBytes)}</p>
                  {actions(m)}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid gap-2">
          {items.map((m) => (
            <li key={m.id}>
              <Card className="flex flex-wrap items-center gap-3 p-2">
                <Thumb m={m} className="size-16 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{m.captionEn || m.captionMl || "(no caption)"}</p>
                  <p className="text-xs text-brown-600">{m.kind} - {size(m.sizeBytes)}{m.credit ? ` - ${m.credit}` : ""}{m.licence ? ` - ${m.licence}` : ""}</p>
                </div>
                {actions(m)}
              </Card>
            </li>
          ))}
        </ul>
      )}
      <MediaDialogs state={dialog} onClose={() => setDialog(null)} />
    </>
  );
}
