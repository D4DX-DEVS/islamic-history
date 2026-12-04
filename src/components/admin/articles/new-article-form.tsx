"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { createArticleAction } from "@/server/actions/cms-articles";

const schema = z.object({ eraId: z.string().min(1, "Choose an era"), topicId: z.string().optional(), titleMl: z.string().trim().min(1, "Enter the Malayalam title").max(300) });
type Values = z.infer<typeof schema>;
type EraOpt = { id: string; name: string; topics: { id: string; name: string }[] };

export function NewArticleForm({ eras }: { eras: EraOpt[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [formError, setFormError] = useState("");
  const { register, handleSubmit, watch, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { eraId: "", topicId: "", titleMl: "" } });
  const topics = eras.find((e) => e.id === watch("eraId"))?.topics ?? [];

  const onSubmit = (v: Values) => start(async () => {
    setFormError("");
    const r = await createArticleAction({ eraId: v.eraId, topicId: v.topicId || null, titleMl: v.titleMl });
    if (!r.ok) { setFormError(r.error); toast.error(r.error); return; }
    toast.success("Draft created");
    router.push(`/admin/articles/${r.id}`);
  });

  return (
    <Card className="max-w-xl p-6">
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <Field label="Era" htmlFor="eraId" error={errors.eraId?.message}>
          <Select id="eraId" aria-invalid={!!errors.eraId} {...register("eraId")}>
            <option value="">Choose an era…</option>{eras.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </Field>
        <Field label="Topic (optional)" htmlFor="topicId" error={errors.topicId?.message}>
          <Select id="topicId" disabled={topics.length === 0} {...register("topicId")}>
            <option value="">No topic</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <Field label="Title (Malayalam)" htmlFor="titleMl" error={errors.titleMl?.message} hint="The English title can be added in the editor.">
          <Input id="titleMl" lang="ml" aria-invalid={!!errors.titleMl} {...register("titleMl")} />
        </Field>
        {formError && <p role="alert" className="text-sm font-semibold text-[#9B2C1F]">{formError}</p>}
        <div><Button type="submit" size="sm" disabled={pending}>{pending ? "Creating…" : "Create draft"}</Button></div>
      </form>
    </Card>
  );
}
