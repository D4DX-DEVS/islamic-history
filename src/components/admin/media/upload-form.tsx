"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { MAX_BYTES } from "@/lib/media-types";
import { ACCEPT, COMPRESSION_NOTE, IMAGE_RULE, uploadMetaSchema, type UploadMeta } from "./schema";

const IMG_RE = /^image\//;
const MB = 1048576;

export function UploadForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<UploadMeta>({
    resolver: zodResolver(uploadMetaSchema), defaultValues: { captionMl: "", captionEn: "", credit: "", licence: "", acknowledged: false },
  });
  const isImage = !!file && IMG_RE.test(file.type);

  const pick = (f: File | null) => {
    setFile(f);
    setFileError(undefined);
    if (!f) return;
    const kind = f.type.startsWith("image/") ? "IMAGE" : f.type.startsWith("audio/") ? "AUDIO" : f.type.startsWith("video/") ? "VIDEO" : null;
    if (!kind) setFileError("Unsupported file. Use JPEG, PNG, WebP, GIF, MP3, M4A, OGG, WAV, MP4 or WebM (SVG is not allowed).");
    else if (f.size > MAX_BYTES[kind]) setFileError(`Too large: the ${kind.toLowerCase()} limit is ${MAX_BYTES[kind] / MB} MB.`);
  };

  const onSubmit = handleSubmit(async (v) => {
    if (!file) { setFileError("Choose a file first."); return; }
    if (fileError) return;
    if (isImage) {
      if (!v.credit) return setError("credit", { message: "Credit is required for images" });
      if (!v.licence) return setError("licence", { message: "Licence is required for images" });
      if (!v.acknowledged) return setError("acknowledged", { message: "Please confirm this rule" });
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      for (const k of ["captionMl", "captionEn", "credit", "licence"] as const) fd.set(k, v[k]);
      fd.set("acknowledged", String(v.acknowledged));
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const r = (await res.json().catch(() => null)) as { ok: boolean; error?: string; note?: string } | null;
      if (!res.ok || !r?.ok) { toast.error(r?.error ?? "Upload failed"); return; }
      toast.success(r.note ? `Uploaded. ${r.note}` : "Uploaded");
      reset(); setFile(null); if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  });

  return (
    <Card className="p-4">
      <h2 className="mb-3 font-head text-lg font-bold text-brown">Upload</h2>
      <form onSubmit={onSubmit} noValidate className="grid gap-4 md:grid-cols-2">
        <Field label="File" htmlFor="m-file" error={fileError} hint="Images up to 10 MB (resized to 1600 px, metadata removed), audio up to 40 MB, video up to 100 MB." className="md:col-span-2">
          <input id="m-file" ref={fileRef} type="file" accept={ACCEPT} onChange={(e) => pick(e.target.files?.[0] ?? null)} className="min-h-12 rounded-xl border border-cream-400 bg-cream-50 p-2.5 text-sm" aria-invalid={!!fileError} />
        </Field>
        <Field label="Caption / alt text (Malayalam)" htmlFor="m-cml" error={errors.captionMl?.message}><Input id="m-cml" lang="ml" aria-invalid={!!errors.captionMl} {...register("captionMl")} /></Field>
        <Field label="Caption / alt text (English)" htmlFor="m-cen" error={errors.captionEn?.message}><Input id="m-cen" aria-invalid={!!errors.captionEn} {...register("captionEn")} /></Field>
        <Field label={`Credit${isImage ? " (required)" : ""}`} htmlFor="m-credit" error={errors.credit?.message} hint="Photographer, museum or source."><Input id="m-credit" aria-invalid={!!errors.credit} {...register("credit")} /></Field>
        <Field label={`Licence${isImage ? " (required)" : ""}`} htmlFor="m-lic" error={errors.licence?.message} hint="e.g. CC BY-SA 4.0, public domain, purchased."><Input id="m-lic" aria-invalid={!!errors.licence} {...register("licence")} /></Field>
        {isImage && (
          <div className="rounded-xl border border-amber bg-amber/20 p-3 md:col-span-2">
            <p className="text-sm font-semibold">{IMAGE_RULE}</p>
            <label className="mt-2 flex min-h-11 items-start gap-2 text-sm font-semibold">
              <input type="checkbox" className="mt-1 size-5 accent-[#3A2214]" aria-invalid={!!errors.acknowledged} {...register("acknowledged")} />
              I confirm this image does not depict the Prophets, the Sahaba or other revered figures.
            </label>
            {errors.acknowledged && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{errors.acknowledged.message}</p>}
          </div>
        )}
        {file && !isImage && <p className="text-sm text-brown-600 md:col-span-2">{COMPRESSION_NOTE}</p>}
        <div className="md:col-span-2"><Button type="submit" disabled={busy || !!fileError}><Upload size={16} aria-hidden /> {busy ? "Uploading..." : "Upload"}</Button></div>
      </form>
    </Card>
  );
}
