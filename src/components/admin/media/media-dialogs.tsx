"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { deleteMediaAction, updateMediaAction } from "@/server/actions/cms-media";
import { COMPRESSION_NOTE, mediaMetaSchema, type MediaMeta } from "./schema";

export type MediaItem = {
  id: string; kind: "IMAGE" | "AUDIO" | "VIDEO" | "MAP" | "DOCUMENT"; url: string; thumbUrl: string | null; mimeType: string | null; sizeBytes: number | null;
  captionMl: string | null; captionEn: string | null; credit: string | null; licence: string | null; createdAt: string;
};
type Usage = { type: string; label: string; href: string };
type State = { mode: "preview" | "edit" | "delete"; item: MediaItem } | null;

function EditForm({ item, onDone }: { item: MediaItem; onDone: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<MediaMeta>({
    resolver: zodResolver(mediaMetaSchema), defaultValues: { captionMl: item.captionMl ?? "", captionEn: item.captionEn ?? "", credit: item.credit ?? "", licence: item.licence ?? "" },
  });
  const isImage = item.kind === "IMAGE";
  const submit = handleSubmit(async (v) => {
    setBusy(true);
    const r = await updateMediaAction(item.id, v);
    setBusy(false);
    if (!r.ok) { toast.error(r.error); return; }
    toast.success("Saved");
    onDone(); router.refresh();
  });
  return (
    <form onSubmit={submit} noValidate className="mt-4 grid gap-4">
      <Field label="Caption / alt text (Malayalam)" htmlFor="e-cml" error={errors.captionMl?.message}><Input id="e-cml" lang="ml" {...register("captionMl")} /></Field>
      <Field label="Caption / alt text (English)" htmlFor="e-cen" error={errors.captionEn?.message}><Input id="e-cen" {...register("captionEn")} /></Field>
      <Field label={`Credit${isImage ? " (required)" : ""}`} htmlFor="e-cr" error={errors.credit?.message}><Input id="e-cr" {...register("credit")} /></Field>
      <Field label={`Licence${isImage ? " (required)" : ""}`} htmlFor="e-li" error={errors.licence?.message}><Input id="e-li" {...register("licence")} /></Field>
      <div className="flex justify-end gap-3">
        <DialogClose asChild><Button type="button" variant="ghost" size="sm">Cancel</Button></DialogClose>
        <Button type="submit" size="sm" disabled={busy}>{busy ? "Saving..." : "Save"}</Button>
      </div>
    </form>
  );
}

function DeleteBody({ item, onDone }: { item: MediaItem; onDone: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [usages, setUsages] = useState<Usage[] | null>(null);
  const [error, setError] = useState<string>();
  const run = async () => {
    setBusy(true);
    const r = (await deleteMediaAction(item.id)) as { ok: boolean; error?: string; usages?: Usage[] };
    setBusy(false);
    if (r.ok) { toast.success("Deleted"); onDone(); router.refresh(); return; }
    setError(r.error);
    setUsages(r.usages ?? null);
  };
  return (
    <>
      <DialogDescription className="mt-2 text-sm leading-7 text-brown-600">
        Permanently delete this file and its record? This cannot be undone. Files still used by articles, eras or timeline items cannot be deleted.
      </DialogDescription>
      {error && <p role="alert" className="mt-3 rounded-xl border border-[#E4B0A6] bg-[#FBEAE6] p-3 text-sm font-semibold">{error}</p>}
      {usages && usages.length > 0 && (
        <ul className="mt-2 list-disc pl-6 text-sm">{usages.map((u, i) => <li key={i}>{u.type}: <a className="underline" href={u.href}>{u.label}</a></li>)}</ul>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <DialogClose asChild><Button type="button" variant="ghost" size="sm">Cancel</Button></DialogClose>
        <Button type="button" variant="danger" size="sm" disabled={busy} onClick={run}>{busy ? "Deleting..." : "Delete"}</Button>
      </div>
    </>
  );
}

export function MediaDialogs({ state, onClose }: { state: State; onClose: () => void }) {
  const m = state?.item;
  return (
    <Dialog open={!!state} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={state?.mode === "preview" ? "max-h-[90vh] max-w-3xl overflow-y-auto" : "max-h-[90vh] overflow-y-auto"}>
        {state && m && (
          <>
            <DialogTitle>{state.mode === "preview" ? "Preview" : state.mode === "edit" ? "Edit details" : "Delete media"}</DialogTitle>
            {state.mode === "preview" && (
              <div className="mt-4 grid gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {m.kind === "IMAGE" && <img src={m.url} alt={m.captionEn ?? ""} className="mx-auto max-h-[60vh] rounded-xl" />}
                {m.kind === "AUDIO" && <audio controls preload="metadata" src={m.url} className="w-full" />}
                {m.kind === "VIDEO" && <video controls preload="metadata" src={m.url} className="max-h-[60vh] w-full rounded-xl" />}
                <p className="text-sm"><b>{m.captionEn}</b><br /><span lang="ml">{m.captionMl}</span></p>
                <p className="text-xs text-brown-600">{m.mimeType} - {m.credit ? `Credit: ${m.credit}` : "No credit"} - {m.licence ? `Licence: ${m.licence}` : "No licence"}</p>
                {m.kind !== "IMAGE" && <p className="text-xs text-brown-600">{COMPRESSION_NOTE}</p>}
                <p className="break-all text-xs text-brown-600">{m.url}</p>
              </div>
            )}
            {state.mode === "edit" && <EditForm item={m} onDone={onClose} />}
            {state.mode === "delete" && <DeleteBody item={m} onDone={onClose} />}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
