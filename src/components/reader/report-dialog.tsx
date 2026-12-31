"use client";
import { useMemo, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Flag } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { submitFeedback } from "@/server/actions/feedback";

type Values = { type: string; details: string };

const KIND = { factual: "ERROR_FACT", source: "ERROR_FACT", language: "ERROR_SPELLING", other: "GENERAL" } as const;

/** FR-75 report-an-error: client validation for UX, authoritative validation + storage in submitFeedback (Feedback table -> CMS queue). */
export function ReportDialog({ locale, articleTitle, articleSlug }: { locale: Locale; articleTitle: string; articleSlug?: string }) {
  const s = S[locale].reader;
  const r = S[locale].report;
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const schema = useMemo(
    () => z.object({ type: z.string().min(1, r.typeRequired), details: z.string().trim().min(10, r.detailsShort).max(2000, r.detailsLong) }),
    [r.typeRequired, r.detailsShort, r.detailsLong],
  );
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { type: "", details: "" } });

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setDone(false); reset(); } }}>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-brown text-amber-soft px-4 text-sm font-bold hover:bg-brown-900"><Flag size={16} aria-hidden /> {s.reportError}</button>
      </DialogTrigger>
      <DialogContent closeLabel={locale === "ml" ? "അടയ്ക്കുക" : "Close"}>
        <DialogTitle>{r.title}</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-brown-600">{r.desc} <b className="text-ink">{articleTitle}</b></DialogDescription>
        {done ? (
          <div className="mt-4 flex flex-col gap-4">
            <p role="status" className="rounded-xl border border-[#B7D9B0] bg-[#E5F2E1] p-4 text-sm leading-relaxed">{r.notConnected}</p>
            <Button variant="ghost" size="sm" onClick={() => setDone(false)} className="self-start">{r.back}</Button>
          </div>
        ) : (
          <form className="mt-4 flex flex-col gap-4" noValidate onSubmit={handleSubmit((v) => start(async () => {
            setError(null);
            const res = await submitFeedback({ kind: KIND[v.type as keyof typeof KIND] ?? "GENERAL", articleSlug, comment: v.details });
            if (res.ok) setDone(true); else setError((r as { sendFailed?: string }).sendFailed ?? res.message);
          }))}>
            <Field label={r.type} htmlFor="rep-type" error={errors.type?.message}>
              <Select id="rep-type" aria-invalid={!!errors.type} {...register("type")}>
                <option value="">—</option>
                {Object.entries(r.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </Field>
            <Field label={r.details} htmlFor="rep-details" hint={r.detailsHint} error={errors.details?.message}>
              <Textarea id="rep-details" rows={5} aria-invalid={!!errors.details} {...register("details")} />
            </Field>
            {error && <p role="alert" className="text-sm font-semibold text-[color:var(--danger)]">{error}</p>}
            <Button type="submit" disabled={pending}>{r.submit}</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
