"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { changeMyPassword } from "@/server/actions/account";
import type { AcctStrings } from "@/i18n/strings-account";
import { changePasswordSchema } from "./schemas";
import { errText, keyText } from "./auth-utils";
import { FormError, FormNote } from "./form-error";
import { PasswordRules } from "./sign-up-form";
import { Section } from "./section";

type V = { current: string; next: string; confirm: string };

export function ChangePasswordForm({ a }: { a: AcctStrings }) {
  const s = a.settings;
  const router = useRouter();
  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm<V>({ resolver: zodResolver(changePasswordSchema), defaultValues: { current: "", next: "", confirm: "" } });
  const [err, setErr] = React.useState<string>();
  const [ok, setOk] = React.useState(false);
  const [busy, start] = React.useTransition();
  return (
    <form
      noValidate
      onSubmit={handleSubmit((v) => {
        setErr(undefined);
        setOk(false);
        start(async () => {
          // On success the server revokes every session and redirects to /sign-in.
          const r = await changeMyPassword({ current: v.current, next: v.next });
          if (r.ok) {
            setOk(true);
            reset();
            router.push("/sign-in");
          } else setErr(errText(a, r.code));
        });
      })}
    >
      <Section title={s.password}>
        <p className="text-xs text-brown-600">{s.passwordHint}</p>
        <Field label={s.currentPassword} htmlFor="cp-cur" error={keyText(a, errors.current?.message)}>
          <Input id="cp-cur" type="password" autoComplete="current-password" aria-invalid={!!errors.current} {...register("current")} />
        </Field>
        <Field label={s.newPassword} htmlFor="cp-new" error={keyText(a, errors.next?.message)}>
          <Input id="cp-new" type="password" autoComplete="new-password" aria-invalid={!!errors.next} {...register("next")} />
        </Field>
        <PasswordRules a={a} value={watch("next") ?? ""} />
        <Field label={s.confirmPassword} htmlFor="cp-conf" error={keyText(a, errors.confirm?.message)}>
          <Input id="cp-conf" type="password" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register("confirm")} />
        </Field>
        <FormError>{err}</FormError>
        {ok && <FormNote>{s.passwordChanged}</FormNote>}
        <div><Button type="submit" variant="outline" disabled={busy}>{s.changePassword}</Button></div>
      </Section>
    </form>
  );
}
