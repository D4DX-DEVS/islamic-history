"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { LookupPicker } from "@/components/admin/articles/lookup-picker";
import { saveSubheadingPicturesAction } from "@/server/actions/cms-books";
import type { SubheadingRow } from "@/server/cms/books";

/** Pictures shown under one sub-heading on the website. Every change is saved at once; the text is never touched. */
export function SubheadingPictures({ bookId, chapterId, row, onClose }: { bookId: string; chapterId: string; row: SubheadingRow; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const pics = row.pictures;
  const ids = pics.map((p) => p.id);
  const save = async (next: string[], done: string) => {
    setBusy(true);
    const r = await saveSubheadingPicturesAction(bookId, chapterId, row.id, next);
    setBusy(false);
    if (r.ok) { toast.success(done); router.refresh(); } else toast.error(r.error);
  };
  const swap = (i: number, j: number) => { const n = [...ids]; [n[i], n[j]] = [n[j], n[i]]; void save(n, "Order saved"); };
  return (
    <div className="my-3 flex flex-col gap-4 rounded-xl border border-cream-300 bg-cream-100 p-4">
      <p className="text-sm text-brown-600">Shown on the website directly under this sub-heading, with the caption and credit from the media library. Changes are saved and go live at once.</p>
      {pics.length > 0 && (
        <ul className="flex flex-col gap-2">
          {pics.map((p, i) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-cream-300 bg-cream-50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of a media-library URL */}
              <img src={p.url} alt="" className="size-16 shrink-0 rounded-lg border border-cream-300 object-cover" />
              <span className="min-w-0 flex-1 text-sm font-semibold [overflow-wrap:anywhere]">{p.label}</span>
              <span className="flex shrink-0">
                {pics.length > 1 && (
                  <>
                    <Button type="button" variant="ghost" size="icon" disabled={busy || i === 0} aria-label={`Move picture ${i + 1} up`} title="Move up" onClick={() => swap(i, i - 1)}><ArrowUp size={16} /></Button>
                    <Button type="button" variant="ghost" size="icon" disabled={busy || i === pics.length - 1} aria-label={`Move picture ${i + 1} down`} title="Move down" onClick={() => swap(i, i + 1)}><ArrowDown size={16} /></Button>
                  </>
                )}
                <Button type="button" variant="ghost" size="icon" disabled={busy} aria-label={`Remove picture ${i + 1} from this sub-heading`} title="Remove (stays in the media library)" onClick={() => void save(ids.filter((x) => x !== p.id), "Picture removed")}><X size={16} /></Button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <LookupPicker
        kind="image" label="Add a picture from the media library" disabled={busy}
        onPick={(m) => (ids.includes(m.id) ? toast.error("This picture is already added here.") : void save([...ids, m.id], "Picture added"))}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>Close</Button>
        <Link href="/admin/media" target="_blank" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brown-500 underline">Upload a new picture <ExternalLink size={14} aria-hidden /></Link>
      </div>
    </div>
  );
}
