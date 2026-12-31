"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { S } from "@/i18n/strings-reader";
import { S as U } from "@/i18n/strings-userdata";
import { saveQuizAttempt } from "@/server/actions/account";
import type { Locale } from "@/i18n/messages";
import { tr, type Quiz } from "@/lib/content/types";
import { summarize, type QuestionResult } from "@/lib/quiz-scoring";

export function QuizResult({ quiz, results, locale, onRetry, signedIn = false }: { quiz: Quiz; results: QuestionResult[]; locale: Locale; onRetry: () => void; signedIn?: boolean }) {
  const t = S[locale].quiz;
  const u = U[locale];
  const sum = summarize(results);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "guest" | "error">(signedIn ? "saving" : "guest");
  const started = useRef(false);
  const run = () => {
    setSave("saving");
    saveQuizAttempt({ quizSlug: quiz.slug, score: sum.correct, total: sum.total })
      .then((r) => setSave(r.ok ? "saved" : r.code === "SIGN_IN_REQUIRED" ? "guest" : "error"))
      .catch(() => setSave("error"));
  };
  useEffect(() => {
    if (!signedIn || started.current) return;
    started.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section aria-labelledby="quiz-score" className="mx-auto flex max-w-[720px] flex-col gap-6">
      <div className="rounded-[28px] bg-banner p-8 text-center text-cream">
        <h2 id="quiz-score" className="text-sm font-bold uppercase tracking-wide text-amber-soft">{t.allDone}</h2>
        <p className="mt-2 font-head text-6xl font-bold" aria-label={`${t.score}: ${sum.correct} / ${sum.total}`}>{sum.correct}<span className="text-3xl text-cream-300"> / {sum.total}</span></p>
        <p className="mt-1 text-cream-300">{t.score} · {sum.percent}% {t.scoreOf}</p>
      </div>

      <div>
        <h3 className="mb-2 font-head text-[color:var(--heading)] text-lg font-bold">{t.review}</h3>
        <ol className="flex flex-col gap-2">
          {quiz.questions.map((q, i) => {
            const r = results[i];
            return (
              <li key={q.id} className="flex items-start gap-3 rounded-xl border border-cream-300 bg-cream-50 p-3">
                {r?.correct ? <CheckCircle2 className="mt-0.5 shrink-0 text-[color:var(--ok)]" size={20} aria-label={t.correct} /> : <XCircle className="mt-0.5 shrink-0 text-[color:var(--danger)]" size={20} aria-label={t.incorrect} />}
                <span>{tr(q.prompt, locale)}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <div role="status" aria-live="polite" className="rounded-xl border border-amber bg-amber/15 px-4 py-3 text-sm">
        {save === "saving" && u.quizSaving}
        {save === "saved" && u.quizSaved}
        {save === "guest" && <Link href="/sign-in" className="font-bold underline underline-offset-4">{u.quizGuest}</Link>}
        {save === "error" && (<>{u.quizSaveFailed} <button type="button" onClick={run} className="min-h-11 font-bold underline underline-offset-4">{u.quizRetrySave}</button></>)}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onRetry}>{t.retry}</Button>
        {quiz.articleSlug && <Button asChild variant="outline"><Link href={`/articles/${quiz.articleSlug}`}>{t.relatedArticle}</Link></Button>}
        <Button asChild variant="ghost"><Link href="/quizzes">{t.otherQuizzes}</Link></Button>
      </div>
    </section>
  );
}
