"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FormProvider, useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, Plus, Save, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { QuizPlayer } from "@/components/quiz/quiz-player";
import { deleteQuizAction, saveQuizAction } from "@/server/actions/cms-quizzes";
import { QuestionEditor, type ArticleOption } from "./question-editor";
import { blankQuestion, quizSchema, toPublicQuiz, type QuizInput } from "./schema";

export function QuizEditor({ initial, articles, isDemo }: { initial: QuizInput; articles: ArticleOption[]; isDemo: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [preview, setPreview] = useState<ReturnType<typeof toPublicQuiz> | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const form = useForm<QuizInput>({ resolver: zodResolver(quizSchema), defaultValues: initial });
  const { register, handleSubmit, control, getValues, formState: { errors } } = form;
  const qs = useFieldArray({ control, name: "questions", keyName: "_key" });
  const slugById = Object.fromEntries(articles.filter((a) => a.status === "PUBLISHED").map((a) => [a.id, a.slug]));

  const onSubmit = handleSubmit((values) =>
    start(async () => {
      const r = await saveQuizAction(values);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Quiz saved");
      if (!values.id) router.replace(`/admin/quizzes/${r.id}`);
      else router.refresh();
    }),
  () => toast.error("Fix the highlighted fields first"));

  const openPreview = () => {
    const parsed = quizSchema.safeParse(getValues());
    if (!parsed.success) { toast.error(`Cannot preview yet: ${parsed.error.issues[0]?.message}`); return; }
    setPreview(toPublicQuiz(parsed.data, { articleSlugById: slugById }));
  };

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <div className="grid gap-4 rounded-card border border-cream-300 bg-cream-50 p-4 md:grid-cols-2">
          <Field label="Title (Malayalam)" htmlFor="quiz-tml" error={errors.titleMl?.message}><Input id="quiz-tml" lang="ml" aria-invalid={!!errors.titleMl} {...register("titleMl")} /></Field>
          <Field label="Title (English)" htmlFor="quiz-ten" hint="Optional."><Input id="quiz-ten" {...register("titleEn")} /></Field>
          <Field label="Linked article" htmlFor="quiz-art" hint="Optional: the article this quiz belongs to.">
            <Select id="quiz-art" {...register("articleId")}>
              <option value="">None</option>
              {articles.map((a) => <option key={a.id} value={a.id}>{a.title}{a.status !== "PUBLISHED" ? ` (${a.status.toLowerCase()})` : ""}</option>)}
            </Select>
          </Field>
          <div className="flex flex-col justify-end gap-2">
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[#3A2214]" {...register("published")} /> Published (visible to readers)</label>
            <p className="text-sm text-brown-600">Sample (DEMO) content: {isDemo ? <Badge tone="amber">DEMO</Badge> : <Badge>No</Badge>} <span className="text-xs">(read-only)</span></p>
          </div>
        </div>

        <div className="grid gap-4">
          {qs.fields.map((f, i) => (
            <QuestionEditor key={f._key} index={i} total={qs.fields.length} articles={articles} onMove={(d) => qs.move(i, i + d)} onRemove={() => qs.remove(i)} />
          ))}
          {errors.questions?.message && <p role="alert" className="text-sm font-semibold text-[#9B2C1F]">{errors.questions.message}</p>}
          <Button type="button" variant="outline" size="sm" className="self-start" disabled={qs.fields.length >= 100} onClick={() => qs.append(blankQuestion("MCQ"))}><Plus size={16} aria-hidden /> Add question</Button>
        </div>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-cream-300 bg-cream py-3">
          <Button type="submit" disabled={pending}><Save size={16} aria-hidden /> {pending ? "Saving..." : "Save quiz"}</Button>
          <Button type="button" variant="ghost" onClick={openPreview}><Eye size={16} aria-hidden /> Preview</Button>
          {initial.id && <Button type="button" variant="ghost" className="ml-auto text-[#9B2C1F]" onClick={() => setConfirmDelete(true)}><Trash2 size={16} aria-hidden /> Delete quiz</Button>}
        </div>
      </form>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogTitle>Preview</DialogTitle>
          <DialogDescription className="mb-3 text-sm text-brown-600">Renders unsaved changes with the public quiz player (English). Nothing is recorded.</DialogDescription>
          {preview && <QuizPlayer quiz={preview} locale="en" />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete this quiz?" confirmLabel="Delete quiz" cancelLabel="Cancel"
        description="All questions, learner attempts and learning-path entries for this quiz are removed. This cannot be undone."
        onConfirm={async () => {
          const r = await deleteQuizAction(initial.id!);
          if (!r.ok) { toast.error(r.error); return; }
          toast.success("Quiz deleted");
          router.replace("/admin/quizzes");
        }}
      />
    </FormProvider>
  );
}
