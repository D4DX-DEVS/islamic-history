"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { updateSettingAction } from "@/server/actions/cms-settings";

type Kind = "number" | "boolean" | "banner";
export type SettingItem = { key: string; kind: Kind; label: string; description: string; value: number | boolean | { ml: string; en: string }; changedBy: string | null; changedAt: string | null };
type Values = { num: string; bool: boolean; ml: string; en: string };

export function SettingForm({ item }: { item: SettingItem }) {
  const router = useRouter();
  const v = item.value;
  const form = useForm<Values>({
    defaultValues: { num: typeof v === "number" ? String(v) : "0", bool: typeof v === "boolean" ? v : false, ml: typeof v === "object" ? v.ml : "", en: typeof v === "object" ? v.en : "" },
  });
  const { errors, isSubmitting, isDirty } = form.formState;

  const onSubmit = form.handleSubmit(async (d) => {
    const value = item.kind === "number" ? Number(d.num) : item.kind === "boolean" ? d.bool : { ml: d.ml, en: d.en };
    try {
      const r = await updateSettingAction(item.key, value);
      if (r.ok) { toast.success(`${item.label} saved`); form.reset(d); router.refresh(); }
      else toast.error(r.error);
    } catch { toast.error("Network problem. Please try again."); }
  });

  return (
    <Card className="p-5">
      <form onSubmit={onSubmit} className="space-y-3" aria-labelledby={`s-${item.key}`}>
        <h2 id={`s-${item.key}`} className="text-lg font-bold text-brown">{item.label}</h2>
        <p className="text-sm text-brown-600">{item.description}</p>
        {item.kind === "number" && (
          <Field label="Days" htmlFor={`f-${item.key}`} error={errors.num?.message} className="max-w-[200px]">
            <Select id={`f-${item.key}`} {...form.register("num", { validate: (x) => (Number.isInteger(Number(x)) && Math.abs(Number(x)) <= 2) || "Must be between -2 and 2" })}>
              {[-2, -1, 0, 1, 2].map((n) => <option key={n} value={n}>{n > 0 ? `+${n}` : n}</option>)}
            </Select>
          </Field>
        )}
        {item.kind === "boolean" && (
          <label className="inline-flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="size-5 accent-[#6B3E26]" {...form.register("bool")} /> Enabled
          </label>
        )}
        {item.kind === "banner" && (
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Malayalam text" htmlFor={`ml-${item.key}`} error={errors.ml?.message}>
              <Input id={`ml-${item.key}`} maxLength={300} {...form.register("ml", { maxLength: { value: 300, message: "Max 300 characters" } })} />
            </Field>
            <Field label="English text" htmlFor={`en-${item.key}`} error={errors.en?.message}>
              <Input id={`en-${item.key}`} maxLength={300} {...form.register("en", { maxLength: { value: 300, message: "Max 300 characters" } })} />
            </Field>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" size="sm" disabled={isSubmitting || !isDirty}>{isSubmitting ? "Saving..." : "Save"}</Button>
          <p className="text-xs text-brown-600">{item.changedBy && item.changedAt ? `Last changed by ${item.changedBy} on ${item.changedAt}` : "Never changed (using the default)"}</p>
        </div>
      </form>
    </Card>
  );
}
