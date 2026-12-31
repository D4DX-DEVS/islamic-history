"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/input";
import { applySiteTheme, clearReaderTheme } from "@/lib/reader-settings";
import { saveSettings } from "@/server/actions/account";
import type { AcctStrings } from "@/i18n/strings-account";
import { readerSchema } from "./schemas";
import type { StoredSettings } from "./settings-defaults";
import { errText } from "./auth-utils";
import { FormError, FormNote } from "./form-error";
import { Section, Toggle } from "./section";

type V = StoredSettings;

export function ReaderSettingsForm({ a, initial }: { a: AcctStrings; initial: V }) {
  const s = a.settings;
  const router = useRouter();
  const saved = React.useRef(initial); // what the account holds now
  const { register, handleSubmit, setValue } = useForm<V>({ resolver: zodResolver(readerSchema) as never, defaultValues: initial });
  const [err, setErr] = React.useState<string>();
  const [ok, setOk] = React.useState(false);
  const [busy, start] = React.useTransition();

  // A theme is applied to the whole site and saved as soon as it is picked. The other fields wait for "Save settings".
  const pickTheme = (theme: V["theme"]) => {
    setErr(undefined);
    setOk(false);
    applySiteTheme(theme);
    clearReaderTheme();
    start(async () => {
      const r = await saveSettings({ ...saved.current, theme }).catch(() => ({ ok: false as const, code: "GENERIC" }));
      if (r.ok) {
        saved.current = { ...saved.current, theme };
        router.refresh();
      } else {
        applySiteTheme(saved.current.theme);
        setValue("theme", saved.current.theme);
        setErr(errText(a, r.code));
      }
    });
  };
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={handleSubmit((v) => {
        setErr(undefined);
        setOk(false);
        start(async () => {
          const r = await saveSettings(v);
          if (r.ok) {
            saved.current = v;
            setOk(true);
            router.refresh();
          } else setErr(errText(a, r.code));
        });
      })}
    >
      <Section title={s.reader}>
        <Field label={s.theme} htmlFor="rs-theme">
          <Select id="rs-theme" {...register("theme", { onChange: (e) => pickTheme(e.target.value) })}>
            {(Object.keys(s.themes) as (keyof typeof s.themes)[]).map((k) => <option key={k} value={k}>{s.themes[k]}</option>)}
          </Select>
        </Field>
        <Field label={s.fontSize} htmlFor="rs-font">
          <Select id="rs-font" {...register("fontSize", { valueAsNumber: true })}>
            {s.fontSizes.map((l, i) => <option key={l} value={i}>{l}</option>)}
          </Select>
        </Field>
        <Field label={s.lineSpacing} htmlFor="rs-line">
          <Select id="rs-line" {...register("lineSpacing", { valueAsNumber: true })}>
            {s.lineSpacings.map((l, i) => <option key={l} value={i}>{l}</option>)}
          </Select>
        </Field>
        <Field label={s.malayalamFont} htmlFor="rs-mlfont">
          <Select id="rs-mlfont" {...register("malayalamFont")}>
            <option value="serif">{s.fonts.serif}</option>
            <option value="sans">{s.fonts.sans}</option>
          </Select>
        </Field>
        <Field label={s.hijri} htmlFor="rs-hijri">
          <Select id="rs-hijri" {...register("hijriAdjust", { valueAsNumber: true })}>
            {[-2, -1, 0, 1, 2].map((n) => <option key={n} value={n}>{n === 0 ? s.hijriZero : (Math.abs(n) === 1 ? s.hijriOne : s.hijriMany).replace("{n}", `${n > 0 ? "+" : "−"}${Math.abs(n)}`)}</option>)}
          </Select>
        </Field>
      </Section>

      <Section title={s.accessibility}>
        <Toggle label={s.dataSaver} {...register("dataSaver")} />
        <Toggle label={s.simpleMode} {...register("simpleMode")} />
        <Toggle label={s.analyticsOptOut} {...register("analyticsOptOut")} />
      </Section>

      <div className="flex flex-col gap-3">
        <FormError>{err}</FormError>
        {ok && <FormNote>{s.saved}</FormNote>}
        <div><Button type="submit" disabled={busy}>{s.saveSettings}</Button></div>
      </div>
    </form>
  );
}
