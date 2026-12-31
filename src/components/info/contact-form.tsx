"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { S } from "@/i18n/strings-account";
import type { Locale } from "@/i18n/messages";
import { makeContactSchema } from "./schemas";
import { submitFeedback } from "@/server/actions/feedback";

type Values = { name: string; email: string; message: string };

export function ContactForm({ locale }: { locale: Locale; smtp?: boolean }) {
  const s = S[locale].about;
  const v = S[locale].validation;
  const schema = React.useMemo(() => makeContactSchema(v), [v]);
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: "", email: "", message: "" } });
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, start] = React.useTransition();
  return (
    <form noValidate onSubmit={handleSubmit((v) => start(async () => {
      setError(null);
      const res = await submitFeedback({ kind: "GENERAL", comment: v.message, contactName: v.name, contactEmail: v.email });
      if (res.ok) setDone(true); else { setDone(false); setError(s.sendFailed); }
    }), () => setDone(false))} className="grid gap-4">
      <Field label={s.name} htmlFor="c-name" error={errors.name?.message}>
        <Input id="c-name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <Field label={s.email} htmlFor="c-email" error={errors.email?.message}>
        <Input id="c-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field label={s.message} htmlFor="c-msg" error={errors.message?.message}>
        <Textarea id="c-msg" rows={5} aria-invalid={!!errors.message} {...register("message")} />
      </Field>
      <div><Button type="submit" disabled={pending}>{s.send}</Button></div>
      {error && <p role="alert" className="text-sm font-semibold text-[color:var(--danger)]">{error}</p>}
      {done && (
        <p role="status" className="rounded-xl bg-[#DCE6F5] p-3 text-sm font-semibold text-[#1F3F73]">
          {s.notConnected}
        </p>
      )}
    </form>
  );
}
