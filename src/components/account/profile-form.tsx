"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { updateProfile } from "@/server/actions/account";
import type { AcctStrings } from "@/i18n/strings-account";
import { profileSchema } from "./schemas";
import { errText, keyText } from "./auth-utils";
import { FormError, FormNote } from "./form-error";
import { Section } from "./section";

type V = { name: string; language: "ml" | "en" };

export function ProfileForm({ a, initial, email, phone }: { a: AcctStrings; initial: V; email: string | null; phone: string | null }) {
  const s = a.settings;
  const router = useRouter();
  const { register, handleSubmit, formState: { errors } } = useForm<V>({ resolver: zodResolver(profileSchema), defaultValues: initial });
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
          const r = await updateProfile(v);
          if (r.ok) {
            setOk(true);
            router.refresh();
          } else setErr(errText(a, r.code));
        });
      })}
    >
      <Section title={s.profile}>
        {(email || phone) && (
          <p className="text-sm text-brown-600">
            {s.signedInAs}: <b className="text-ink">{email ?? phone}</b>
          </p>
        )}
        <Field label={s.name} htmlFor="pf-name" error={keyText(a, errors.name?.message)}>
          <Input id="pf-name" autoComplete="name" aria-invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label={s.language} htmlFor="pf-lang">
          <Select id="pf-lang" {...register("language")}>
            <option value="ml">മലയാളം</option>
            <option value="en">English</option>
          </Select>
        </Field>
        <FormError>{err}</FormError>
        {ok && <FormNote>{s.saved}</FormNote>}
        <div><Button type="submit" disabled={busy}>{s.saveProfile}</Button></div>
      </Section>
    </form>
  );
}
