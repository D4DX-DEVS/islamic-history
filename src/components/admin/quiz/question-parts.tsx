"use client";
import { useFieldArray, useFormContext } from "react-hook-form";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIMITS, type QuizInput } from "./schema";

// Sub-editors for the type-specific parts of one question. All use the surrounding react-hook-form context.
export const errMsg = (e: unknown): string | undefined => {
  const x = e as { message?: string; root?: { message?: string } } | undefined;
  return x?.message ?? x?.root?.message;
};
const iconBtn = "size-11 min-h-11 shrink-0";

export function McqEditor({ q }: { q: number }) {
  const { control, register, watch, setValue, formState: { errors } } = useFormContext<QuizInput>();
  const { fields, append, remove } = useFieldArray({ control, name: `questions.${q}.options`, keyName: "_key" });
  const correct = watch(`questions.${q}.correctIndex`);
  const qe = errors.questions?.[q];
  const [min, max] = LIMITS.mcq;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">Options ({min}-{max}); select the one correct answer</legend>
      {fields.map((f, j) => (
        <div key={f._key} className="flex flex-wrap items-start gap-2 rounded-xl border border-cream-300 bg-cream p-2">
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <input type="radio" name={`correct-${q}`} className="size-5 accent-[#3A2214]" checked={correct === j} onChange={() => setValue(`questions.${q}.correctIndex`, j, { shouldDirty: true })} />
            Correct<span className="sr-only"> (option {j + 1})</span>
          </label>
          <div className="min-w-[10rem] flex-1">
            <Input aria-label={`Option ${j + 1} Malayalam`} placeholder="Malayalam" lang="ml" aria-invalid={!!qe?.options?.[j]?.ml} {...register(`questions.${q}.options.${j}.ml`)} />
            {errMsg(qe?.options?.[j]?.ml) && <p role="alert" className="mt-1 text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.options?.[j]?.ml)}</p>}
          </div>
          <Input aria-label={`Option ${j + 1} English`} placeholder="English (optional)" className="min-w-[10rem] flex-1" {...register(`questions.${q}.options.${j}.en`)} />
          <Button type="button" variant="ghost" className={iconBtn} aria-label={`Remove option ${j + 1}`} disabled={fields.length <= min}
            onClick={() => { remove(j); setValue(`questions.${q}.correctIndex`, correct === j ? 0 : correct > j ? correct - 1 : correct, { shouldDirty: true }); }}>
            <Trash2 size={16} aria-hidden />
          </Button>
        </div>
      ))}
      {errMsg(qe?.options) && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.options)}</p>}
      {errMsg(qe?.correctIndex) && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.correctIndex)}</p>}
      <Button type="button" variant="ghost" size="sm" className="self-start" disabled={fields.length >= max} onClick={() => append({ ml: "", en: "" })}><Plus size={16} aria-hidden /> Add option</Button>
    </fieldset>
  );
}

export function TrueFalseEditor({ q }: { q: number }) {
  const { watch, setValue } = useFormContext<QuizInput>();
  const v = watch(`questions.${q}.tfCorrect`);
  return (
    <fieldset className="flex flex-wrap gap-4">
      <legend className="mb-1 text-sm font-semibold">The statement is</legend>
      {([[true, "True (ശരി)"], [false, "False (തെറ്റ്)"]] as const).map(([val, label]) => (
        <label key={String(val)} className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="radio" name={`tf-${q}`} className="size-5 accent-[#3A2214]" checked={v === val} onChange={() => setValue(`questions.${q}.tfCorrect`, val, { shouldDirty: true })} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

export function PairsEditor({ q }: { q: number }) {
  const { control, register, formState: { errors } } = useFormContext<QuizInput>();
  const { fields, append, remove } = useFieldArray({ control, name: `questions.${q}.pairs`, keyName: "_key" });
  const qe = errors.questions?.[q];
  const [min, max] = LIMITS.pairs;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">Pairs ({min}-{max}); the player shuffles the right-hand side</legend>
      {fields.map((f, j) => (
        <div key={f._key} className="grid gap-2 rounded-xl border border-cream-300 bg-cream p-2 sm:grid-cols-[1fr_1fr_auto]">
          <div className="grid gap-2">
            <Input aria-label={`Pair ${j + 1} left Malayalam`} placeholder="Left (Malayalam)" lang="ml" aria-invalid={!!qe?.pairs?.[j]?.leftMl} {...register(`questions.${q}.pairs.${j}.leftMl`)} />
            <Input aria-label={`Pair ${j + 1} left English`} placeholder="Left (English, optional)" {...register(`questions.${q}.pairs.${j}.leftEn`)} />
            {errMsg(qe?.pairs?.[j]?.leftMl) && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.pairs?.[j]?.leftMl)}</p>}
          </div>
          <div className="grid gap-2">
            <Input aria-label={`Pair ${j + 1} right Malayalam`} placeholder="Right (Malayalam)" lang="ml" aria-invalid={!!qe?.pairs?.[j]?.rightMl} {...register(`questions.${q}.pairs.${j}.rightMl`)} />
            <Input aria-label={`Pair ${j + 1} right English`} placeholder="Right (English, optional)" {...register(`questions.${q}.pairs.${j}.rightEn`)} />
            {errMsg(qe?.pairs?.[j]?.rightMl) && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.pairs?.[j]?.rightMl)}</p>}
          </div>
          <Button type="button" variant="ghost" className={iconBtn} aria-label={`Remove pair ${j + 1}`} disabled={fields.length <= min} onClick={() => remove(j)}><Trash2 size={16} aria-hidden /></Button>
        </div>
      ))}
      {errMsg(qe?.pairs) && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.pairs)}</p>}
      <Button type="button" variant="ghost" size="sm" className="self-start" disabled={fields.length >= max} onClick={() => append({ leftMl: "", leftEn: "", rightMl: "", rightEn: "" })}><Plus size={16} aria-hidden /> Add pair</Button>
    </fieldset>
  );
}

export function OrderEditor({ q }: { q: number }) {
  const { control, register, formState: { errors } } = useFormContext<QuizInput>();
  const { fields, append, remove, move } = useFieldArray({ control, name: `questions.${q}.items`, keyName: "_key" });
  const qe = errors.questions?.[q];
  const [min, max] = LIMITS.order;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">Items in the CORRECT order ({min}-{max}); the player shuffles them</legend>
      {fields.map((f, j) => (
        <div key={f._key} className="flex flex-wrap items-start gap-2 rounded-xl border border-cream-300 bg-cream p-2">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-brown font-bold text-cream">{j + 1}</span>
          <div className="min-w-[10rem] flex-1">
            <Input aria-label={`Item ${j + 1} Malayalam`} placeholder="Malayalam" lang="ml" aria-invalid={!!qe?.items?.[j]?.ml} {...register(`questions.${q}.items.${j}.ml`)} />
            {errMsg(qe?.items?.[j]?.ml) && <p role="alert" className="mt-1 text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.items?.[j]?.ml)}</p>}
          </div>
          <Input aria-label={`Item ${j + 1} English`} placeholder="English (optional)" className="min-w-[10rem] flex-1" {...register(`questions.${q}.items.${j}.en`)} />
          <Button type="button" variant="ghost" className={iconBtn} aria-label={`Move item ${j + 1} up`} disabled={j === 0} onClick={() => move(j, j - 1)}><ArrowUp size={16} aria-hidden /></Button>
          <Button type="button" variant="ghost" className={iconBtn} aria-label={`Move item ${j + 1} down`} disabled={j === fields.length - 1} onClick={() => move(j, j + 1)}><ArrowDown size={16} aria-hidden /></Button>
          <Button type="button" variant="ghost" className={iconBtn} aria-label={`Remove item ${j + 1}`} disabled={fields.length <= min} onClick={() => remove(j)}><Trash2 size={16} aria-hidden /></Button>
        </div>
      ))}
      {errMsg(qe?.items) && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{errMsg(qe?.items)}</p>}
      <Button type="button" variant="ghost" size="sm" className="self-start" disabled={fields.length >= max} onClick={() => append({ ml: "", en: "" })}><Plus size={16} aria-hidden /> Add item</Button>
    </fieldset>
  );
}

