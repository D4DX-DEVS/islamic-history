"use client";
import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { sendOtp, signInWithOtp } from "@/server/actions/auth";
import type { AcctStrings } from "@/i18n/strings-account";
import { otpSchema, phoneSchema } from "./schemas";
import { errText, keyText, normalizePhone } from "./auth-utils";
import { useAfterAuth } from "./use-after-auth";
import { authErrorToast } from "@/components/ui/auth-notice";
import { FormError, FormNote } from "./form-error";

export function PhoneOtpForm({ a, labels, next }: { a: AcctStrings; labels: { phone: string; phoneHint: string; send: string }; next: string }) {
  const done = useAfterAuth(next);
  const [phone, setPhone] = React.useState<string | null>(null); // E.164 once a code was requested
  const [note, setNote] = React.useState<string>();
  const [err, setErr] = React.useState<string>();
  const [busy, start] = React.useTransition();
  const p = useForm<{ phone: string }>({ resolver: zodResolver(phoneSchema), defaultValues: { phone: "" } });
  const o = useForm<{ code: string }>({ resolver: zodResolver(otpSchema), defaultValues: { code: "" } });

  if (phone) {
    return (
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={o.handleSubmit((v) => {
          setErr(undefined);
          start(async () => {
            const r = await signInWithOtp({ phone, code: v.code });
            if (r.ok) done();
            else { const m = errText(a, r.code); setErr(m); authErrorToast(m); }
          });
        })}
      >
        <FormNote>{note}</FormNote>
        <Field label={a.signIn.codeLabel} htmlFor="otp-code" error={keyText(a, o.formState.errors.code?.message)}>
          <Input id="otp-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-invalid={!!o.formState.errors.code} {...o.register("code")} />
        </Field>
        <FormError>{err}</FormError>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={busy} className="flex-1">{busy ? a.signIn.submitting : a.signIn.verify}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => { setPhone(null); setErr(undefined); setNote(undefined); o.reset(); }}>{a.signIn.changeNumber}</Button>
        </div>
      </form>
    );
  }
  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={p.handleSubmit((v) => {
        setErr(undefined);
        const e164 = normalizePhone(v.phone);
        if (!e164) {
          p.setError("phone", { message: "phone_invalid" });
          return;
        }
        start(async () => {
          const r = await sendOtp(e164);
          if (!r.ok) {
            setErr(errText(a, r.code));
            return;
          }
          setNote(r.delivery === "sent" ? a.signIn.otpSent.replace("{phone}", e164) : a.signIn.otpDevLog);
          setPhone(e164);
        });
      })}
    >
      <Field label={labels.phone} htmlFor="phone" hint={labels.phoneHint} error={keyText(a, p.formState.errors.phone?.message)}>
        <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" aria-invalid={!!p.formState.errors.phone} {...p.register("phone")} />
      </Field>
      <FormError>{err}</FormError>
      <Button type="submit" variant="outline" disabled={busy} className="w-full">{busy ? a.signIn.sending : labels.send}</Button>
    </form>
  );
}
