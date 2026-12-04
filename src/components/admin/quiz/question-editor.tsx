"use client";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
import { McqEditor, OrderEditor, PairsEditor, TrueFalseEditor, errMsg } from "./question-parts";
import { QUESTION_TYPES, TYPE_LABEL, type QuizInput } from "./schema";

export type ArticleOption = { id: string; slug: string; status: string; title: string };

export function QuestionEditor({ index, total, articles, onMove, onRemove }: {
  index: number; total: number; articles: ArticleOption[]; onMove: (delta: -1 | 1) => void; onRemove: () => void;
}) {
  const { register, watch, formState: { errors } } = useFormContext<QuizInput>();
  const [confirm, setConfirm] = useState(false);
  const type = watch(`questions.${index}.type`);
  const qe = errors.questions?.[index];
  const n = index + 1;
  return (
    <section aria-label={`Question ${n}`} className="rounded-card border border-cream-300 bg-cream-50 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-head text-lg font-bold text-brown">Question {n}</h3>
        <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Move question ${n} up`} disabled={index === 0} onClick={() => onMove(-1)}><ArrowUp size={16} aria-hidden /></Button>
        <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Move question ${n} down`} disabled={index === total - 1} onClick={() => onMove(1)}><ArrowDown size={16} aria-hidden /></Button>
        <Button type="button" variant="ghost" className="min-h-11 px-3 text-[#9B2C1F]" aria-label={`Delete question ${n}`} onClick={() => setConfirm(true)}><Trash2 size={16} aria-hidden /> Delete</Button>
      </div>
      <div className="grid gap-4">
        <Field label="Question type" htmlFor={`q${n}-type`}>
          <Select id={`q${n}-type`} {...register(`questions.${index}.type`)}>
            {QUESTION_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Prompt (Malayalam)" htmlFor={`q${n}-pml`} error={errMsg(qe?.promptMl)}>
            <Textarea id={`q${n}-pml`} lang="ml" rows={2} aria-invalid={!!qe?.promptMl} {...register(`questions.${index}.promptMl`)} />
          </Field>
          <Field label="Prompt (English)" htmlFor={`q${n}-pen`} hint="Optional. Falls back to Malayalam when empty.">
            <Textarea id={`q${n}-pen`} rows={2} {...register(`questions.${index}.promptEn`)} />
          </Field>
        </div>
        {type === "MCQ" && <McqEditor q={index} />}
        {type === "TRUE_FALSE" && <TrueFalseEditor q={index} />}
        {type === "MATCH_PAIRS" && <PairsEditor q={index} />}
        {type === "ORDER_EVENTS" && <OrderEditor q={index} />}
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Explanation (Malayalam)" htmlFor={`q${n}-eml`}><Textarea id={`q${n}-eml`} lang="ml" rows={2} {...register(`questions.${index}.explanationMl`)} /></Field>
          <Field label="Explanation (English)" htmlFor={`q${n}-een`}><Textarea id={`q${n}-een`} rows={2} {...register(`questions.${index}.explanationEn`)} /></Field>
        </div>
        <Field label="Link to article (shown after answering)" htmlFor={`q${n}-link`} hint="The public player links only to published articles.">
          <Select id={`q${n}-link`} {...register(`questions.${index}.linkArticleId`)}>
            <option value="">No link</option>
            {articles.map((a) => <option key={a.id} value={a.id}>{a.title}{a.status !== "PUBLISHED" ? ` (${a.status.toLowerCase()})` : ""}</option>)}
          </Select>
        </Field>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={`Delete question ${n}?`} description="The question is removed when you save the quiz. This cannot be undone after saving." confirmLabel="Delete question" cancelLabel="Cancel" onConfirm={onRemove} />
    </section>
  );
}
