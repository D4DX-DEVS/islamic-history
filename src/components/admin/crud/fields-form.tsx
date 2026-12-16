"use client";
import * as React from "react";
import { Controller, useForm, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Select, Textarea } from "@/components/ui/input";
import { buildSchema } from "@/server/cms/crud/schema";
import type { FieldDef, FieldErrors, Opt } from "@/server/cms/crud/types";
import { MultiSelect, TagsInput } from "./multi-inputs";
import { RelationsEditor, type RelationRow } from "./relations-editor";

export type SubmitResult = { ok: true } | { ok: false; error: string; fieldErrors?: FieldErrors };

const langProps = (f: FieldDef) =>
  f.lang === "ar" ? { dir: "rtl" as const, lang: "ar", className: "font-ar text-lg" } : f.lang === "ml" ? { lang: "ml", className: "font-ml" } : {};

function group(fields: FieldDef[]): FieldDef[][] {
  const out: FieldDef[][] = [];
  for (const f of fields) {
    const last = out[out.length - 1];
    if (f.row && last && last[0].row === f.row) last.push(f);
    else out.push([f]);
  }
  return out;
}

/** Generic form rendered from field definitions. Server re-validates everything; this gives instant feedback. */
export function FieldsForm({ fields, initial, options, readOnly, excludeId, submitLabel, onSubmit, onSaved, extraActions, idPrefix = "f" }: {
  fields: FieldDef[]; initial: Record<string, unknown>; options: Record<string, Opt[]>; readOnly?: boolean; excludeId?: string;
  submitLabel: string; onSubmit: (values: Record<string, unknown>) => Promise<SubmitResult>; onSaved?: () => void;
  extraActions?: React.ReactNode; idPrefix?: string;
}) {
  const schema = React.useMemo(() => buildSchema(fields), [fields]);
  const form = useForm<FieldValues>({ resolver: zodResolver(schema as never) as unknown as Resolver<FieldValues>, defaultValues: initial });
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = form;
  const [formError, setFormError] = React.useState<string | null>(null);
  const err = (name: string) => (errors[name]?.message as string | undefined);

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    const r = await onSubmit(values);
    if (r.ok) { toast.success("Saved"); onSaved?.(); return; }
    if (r.fieldErrors) for (const [k, m] of Object.entries(r.fieldErrors)) setError(k, { message: m });
    setFormError(r.error);
    toast.error(r.error);
  });

  const control_ = (f: FieldDef) => {
    const id = `${idPrefix}-${f.name}`;
    const common = { id, "aria-invalid": !!err(f.name) || undefined, ...langProps(f) };
    switch (f.type) {
      case "textarea": return <Textarea rows={f.rows ?? (f.lang ? 5 : 4)} {...common} {...register(f.name)} className={`${common.className ?? ""} min-h-28`} />;
      case "number": return <Input type="number" inputMode={f.float ? "decimal" : "numeric"} step={f.float ? "any" : 1} {...common} {...register(f.name)} />;
      case "boolean": return (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" id={id} className="size-5 accent-brown" {...register(f.name)} />
          <span>{f.hint ?? "Yes"}</span>
        </label>
      );
      case "enum": case "select": {
        const opts = f.options ?? options[f.name] ?? [];
        return (
          <Select {...common} {...register(f.name)}>
            {!f.required && <option value="">None</option>}
            {opts.filter((o) => o.value !== excludeId || f.type === "enum").map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        );
      }
      case "datetime": return <Input type="datetime-local" {...common} {...register(f.name)} />;
      case "url": return <Input type="text" inputMode="url" placeholder="https://" {...common} {...register(f.name)} />;
      case "slug": return <Input placeholder="auto-generated if empty" autoCapitalize="none" spellCheck={false} {...common} {...register(f.name)} />;
      case "json-latlng": return <Textarea rows={5} spellCheck={false} className="font-mono text-sm" {...common} {...register(f.name)} />;
      case "tags": return <Controller control={control} name={f.name} render={({ field }) => <TagsInput id={id} value={field.value ?? []} onChange={field.onChange} disabled={readOnly} />} />;
      case "multiselect": return (
        <Controller control={control} name={f.name} render={({ field }) => (
          <MultiSelect id={id} value={field.value ?? []} onChange={field.onChange} options={options[f.name] ?? []} ordered={!!f.join?.orderKey} excludeId={f.excludeSelf ? excludeId : undefined} disabled={readOnly} />
        )} />
      );
      case "relations": return (
        <Controller control={control} name={f.name} render={({ field }) => (
          <RelationsEditor id={id} value={(field.value ?? []) as RelationRow[]} onChange={field.onChange} options={options["teacherIds"] ?? options["peopleIds"] ?? []} excludeId={excludeId} disabled={readOnly} />
        )} />
      );
      default: return <Input {...common} {...register(f.name)} />;
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <fieldset disabled={readOnly || isSubmitting} className="flex flex-col gap-5 disabled:opacity-100">
        {group(fields).map((g) => (
          <div key={g[0].name} className={g.length === 3 ? "grid gap-4 md:grid-cols-3" : g.length === 2 ? "grid gap-4 md:grid-cols-2" : ""}>
            {g.map((f) => (
              <Field key={f.name} label={f.label + (f.required ? " *" : "")} htmlFor={`${idPrefix}-${f.name}`} error={err(f.name)} hint={f.type === "boolean" ? undefined : f.hint}>
                {control_(f)}
              </Field>
            ))}
          </div>
        ))}
      </fieldset>
      {formError && <p role="alert" className="rounded-xl border border-[#E4B0A6] bg-[#FBEAE6] px-4 py-3 text-sm font-semibold text-[#7A1F13]">{formError}</p>}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={isSubmitting}>{isSubmitting && <Loader2 className="animate-spin" size={16} aria-hidden />}{isSubmitting ? "Saving…" : submitLabel}</Button>
          {extraActions}
        </div>
      )}
    </form>
  );
}
