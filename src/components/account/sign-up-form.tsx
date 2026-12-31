"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { signUp } from "@/server/actions/auth";
import type { AcctStrings } from "@/i18n/strings-account";
import { signUpSchema } from "./schemas";
import { errText, keyText, passwordRules } from "./auth-utils";
import { useAfterAuth } from "./use-after-auth";
import { authErrorToast } from "@/components/ui/auth-notice";
import { FormError } from "./form-error";

type V = { name: string; email: string; password: string };

export function PasswordRules({ a, value }: { a: AcctStrings; value: string }) {
  const r = passwordRules(value);
  const rows = [
    [r.len, a.signUp.ruleLen],
    [r.letter, a.signUp.ruleLetter],
    [r.digit, a.signUp.ruleDigit],
  ] as const;
  return (
    <ul aria-label={a.signUp.rulesTitle} className="grid gap-1 text-sm">
      {rows.map(([ok, label]) => (
        <li key={label} className={ok ? "flex items-center gap-2 text-[color:var(--rule-ok)]" : "flex items-center gap-2 text-brown-600"}>
          {ok ? <Check size={16} aria-hidden /> : <Circle size={16} aria-hidden />}
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}

export function SignUpForm({ a, next }: { a: AcctStrings; next: string }) {
  const done = useAfterAuth(next);
  const { register, handleSubmit, formState: { errors } } = useForm<V>({ resolver: zodResolver(signUpSchema), defaultValues: { name: "", email: "", password: "" } });
  const [err, setErr] = React.useState<string>();
  const [busy, start] = React.useTransition();
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={handleSubmit((v) => {
        setErr(undefined);
        start(async () => {
          const r = await signUp({ name: v.name.trim() || undefined, email: v.email, password: v.password });
          if (r.ok) done();
          else { const m = errText(a, r.code); setErr(m); authErrorToast(m); }
        });
      })}
    >
      <Field label={a.signUp.name} htmlFor="su-name" error={keyText(a, errors.name?.message)}>
        <Input id="su-name" className="min-h-11 lg:min-h-10" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <Field label={a.signUp.email} htmlFor="su-email" error={keyText(a, errors.email?.message)}>
        <Input id="su-email" className="min-h-11 lg:min-h-10" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field label={a.signUp.password} htmlFor="su-pass" error={keyText(a, errors.password?.message)}>
        <Input id="su-pass" className="min-h-11 lg:min-h-10" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
      </Field>
      <FormError>{err}</FormError>
      <Button type="submit" size="sm" disabled={busy} className="mt-1 w-full lg:min-h-10">{busy ? a.signUp.submitting : a.signUp.submit}</Button>
    </form>
  );
}
