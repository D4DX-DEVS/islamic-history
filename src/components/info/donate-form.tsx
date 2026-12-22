"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { S } from "@/i18n/strings-account";
import type { Locale } from "@/i18n/messages";
import { cn } from "@/lib/utils";
import { DONATION_PRESETS, makeDonateSchema } from "./schemas";

type Values = { amount: number | string; monthly: boolean; email: string };
const ring = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";

export function DonateForm({ locale, paymentsConfigured }: { locale: Locale; paymentsConfigured: boolean }) {
  const s = S[locale].donate;
  const v = S[locale].validation;
  const schema = React.useMemo(() => makeDonateSchema(v), [v]);
  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema) as never,
    defaultValues: { amount: 500, monthly: false, email: "" },
  });
  const [done, setDone] = React.useState(false);
  const amount = Number(watch("amount")) || 0;
  const monthly = watch("monthly");

  return (
    <form noValidate onSubmit={handleSubmit(() => setDone(true), () => setDone(false))} className="grid gap-6">
      <fieldset>
        <legend className="mb-2 text-sm font-bold">{s.frequency}</legend>
        <div role="radiogroup" className="flex gap-2">
          {[[s.once, false], [s.monthly, true]].map(([label, val]) => (
            <button
              key={String(val)} type="button" role="radio" aria-checked={monthly === val}
              onClick={() => setValue("monthly", val as boolean)}
              className={cn("min-h-12 flex-1 rounded-full text-[15px] font-bold", ring, monthly === val ? "bg-brown text-amber-soft" : "border border-cream-400 bg-cream-50 hover:bg-cream-200")}
            >{label as string}</button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-bold">{s.amount}</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {DONATION_PRESETS.map((p) => (
            <button
              key={p} type="button" aria-pressed={amount === p}
              onClick={() => setValue("amount", p, { shouldValidate: true })}
              className={cn("min-h-14 rounded-2xl border-2 text-lg font-bold", ring, amount === p ? "border-brown bg-cream-200" : "border-cream-400 bg-cream-50 hover:bg-cream-100")}
            >₹{p}</button>
          ))}
        </div>
      </fieldset>

      <Field label={s.custom} htmlFor="d-amount" error={errors.amount?.message as string | undefined}>
        <Input id="d-amount" type="number" inputMode="numeric" min={10} step={1} aria-invalid={!!errors.amount} {...register("amount")} />
      </Field>
      <Field label={s.receiptEmail} htmlFor="d-email" hint={s.receiptHint} error={errors.email?.message as string | undefined}>
        <Input id="d-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </Field>

      <div>
        <p className="mb-1 text-sm font-bold">{s.method}</p>
        <p className="text-sm text-brown-600">{s.methods}</p>
      </div>

      <p role="note" className="rounded-xl border border-amber/60 bg-amber-pale/40 p-3 text-sm leading-7">
        {paymentsConfigured ? s.configuredNote : s.notConfigured}
      </p>
      <Button type="submit" size="lg" variant="accent">
        {s.submit(amount > 0 ? amount : 0, monthly)}
      </Button>
      {done && <p role="status" className="rounded-xl bg-[#DCE6F5] p-3 text-sm font-semibold text-[#1F3F73]">{s.validated}</p>}
      <p className="text-xs text-brown-600">{s.iosNote}</p>
    </form>
  );
}
