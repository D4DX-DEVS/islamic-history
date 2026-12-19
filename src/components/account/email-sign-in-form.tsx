"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { signInWithPassword } from "@/server/actions/auth";
import type { AcctStrings } from "@/i18n/strings-account";
import { signInSchema } from "./schemas";
import { errText, keyText } from "./auth-utils";
import { useAfterAuth } from "./use-after-auth";
import { authErrorToast } from "@/components/ui/auth-notice";
import { FormError } from "./form-error";

type V = { email: string; password: string };

export function EmailSignInForm({ a, labels, next }: { a: AcctStrings; labels: { email: string; password: string }; next: string }) {
  const done = useAfterAuth(next);
  const { register, handleSubmit, formState: { errors } } = useForm<V>({ resolver: zodResolver(signInSchema), defaultValues: { email: "", password: "" } });
  const [err, setErr] = React.useState<string>();
  const [busy, start] = React.useTransition();
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={handleSubmit((v) => {
        setErr(undefined);
        start(async () => {
          const r = await signInWithPassword({ email: v.email, password: v.password });
          if (r.ok) done();
          else { const m = errText(a, r.code); setErr(m); authErrorToast(m); }
        });
      })}
    >
      <Field label={labels.email} htmlFor="si-email" error={keyText(a, errors.email?.message)}>
        <Input id="si-email" className="min-h-11 lg:min-h-10" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
      </Field>
      <Field label={labels.password} htmlFor="si-pass" error={keyText(a, errors.password?.message)}>
        <Input id="si-pass" className="min-h-11 lg:min-h-10" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} />
      </Field>
      <FormError>{err}</FormError>
      <Button type="submit" size="sm" disabled={busy} className="mt-1 w-full lg:min-h-10">{busy ? a.signIn.submitting : a.signIn.submit}</Button>
    </form>
  );
}
