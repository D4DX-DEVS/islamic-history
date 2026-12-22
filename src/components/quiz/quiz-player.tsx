"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { tr, type Question, type Quiz } from "@/lib/content/types";
import { isAnswered, scoreQuestion, shuffledIndices, type Answer, type QuestionResult } from "@/lib/quiz-scoring";
import { MatchPairsView, McqView, OrderEventsView, TrueFalseView } from "./question-views";
import { QuizResult } from "./quiz-result";

const initialDraft = (q: Question, seed: number): Answer | undefined =>
  q.type === "ORDER_EVENTS" ? { type: "ORDER_EVENTS", order: shuffledIndices(q.items.length, seed) } : undefined;

/** Correct answer for display after checking (FR-48). */
function CorrectAnswer({ q, locale }: { q: Question; locale: Locale }) {
  const t = S[locale].quiz;
  if (q.type === "MCQ") return <p><b>{t.rightAnswer}:</b> {tr(q.options.find((o) => o.id === q.correct)?.text, locale)}</p>;
  if (q.type === "TRUE_FALSE") return <p><b>{t.rightAnswer}:</b> {q.correct ? t.true : t.false}</p>;
  if (q.type === "MATCH_PAIRS")
    return (<div><b>{t.correctPairs}:</b><ul className="mt-1 list-disc ps-5">{q.pairs.map((p, i) => <li key={i}>{tr(p.left, locale)} — {tr(p.right, locale)}</li>)}</ul></div>);
  return (<div><b>{t.correctOrder}:</b><ol className="mt-1 list-decimal ps-5">{q.items.map((it, i) => <li key={i}>{tr(it, locale)}</li>)}</ol></div>);
}

export function QuizPlayer({ quiz, locale, signedIn = false }: { quiz: Quiz; locale: Locale; signedIn?: boolean }) {
  const t = S[locale].quiz;
  const total = quiz.questions.length;
  const attempt = useRef(1);
  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<Answer | undefined>(() => (total ? initialDraft(quiz.questions[0], 1) : undefined));
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<QuestionResult[]>([]);
  const [done, setDone] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  if (total === 0) return <p>{t.noQuestions}</p>;

  const seedFor = (i: number) => attempt.current * 1009 + i * 31;
  const restart = () => {
    attempt.current += 1;
    setIndex(0); setResults([]); setChecked(false); setDone(false);
    setDraft(initialDraft(quiz.questions[0], seedFor(0)));
  };

  if (done) return <QuizResult key={attempt.current} quiz={quiz} results={results} locale={locale} onRetry={restart} signedIn={signedIn} />;

  const q = quiz.questions[index];
  const seed = seedFor(index);
  const result = checked ? results[index] : undefined;
  const canCheck = isAnswered(q, draft);
  const isLast = index === total - 1;
  const link = q.articleSlug ?? quiz.articleSlug;
  const common = { q: q as never, draft, onChange: setDraft, locked: checked, locale };

  const check = () => {
    setResults((r) => { const n = [...r]; n[index] = scoreQuestion(q, draft); return n; });
    setChecked(true);
  };
  const advance = () => {
    if (isLast) { setDone(true); return; }
    setIndex(index + 1); setChecked(false); setDraft(initialDraft(quiz.questions[index + 1], seedFor(index + 1)));
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const r = result;

  return (
    <section aria-label={tr(quiz.title, locale)} className="mx-auto flex max-w-[720px] flex-col gap-5">
      <div className="flex items-center justify-between gap-3 text-sm font-bold text-brown-600">
        <span>{t.question} {index + 1} {t.of} {total}</span>
      </div>
      <div role="progressbar" aria-label={t.progress} aria-valuemin={0} aria-valuemax={total} aria-valuenow={index + (checked ? 1 : 0)} className="h-2 overflow-hidden rounded-full bg-cream-200">
        <div className="h-full bg-amber transition-[width]" style={{ width: `${((index + (checked ? 1 : 0)) / total) * 100}%` }} />
      </div>

      <h2 ref={headingRef} tabIndex={-1} className="font-head text-[color:var(--heading)] text-2xl font-bold leading-snug outline-none">{tr(q.prompt, locale)}</h2>

      {q.type === "MCQ" && <McqView {...common} q={q} />}
      {q.type === "TRUE_FALSE" && <TrueFalseView {...common} q={q} />}
      {q.type === "MATCH_PAIRS" && <MatchPairsView {...common} q={q} seed={seed} />}
      {q.type === "ORDER_EVENTS" && <OrderEventsView {...common} q={q} />}

      <div aria-live="polite">
        {r && (
          <div className={`rounded-2xl border-2 p-4 ${r.correct ? "border-[#2F7A2A] bg-[#D8EBD3] text-[#1F4D1A]" : "border-[#9B2C1F] bg-[#FBEAE6] text-[#5A170E]"}`}>
            <p className="flex items-center gap-2 font-head text-lg font-bold">
              {r.correct ? <CheckCircle2 size={22} aria-hidden /> : <XCircle size={22} aria-hidden />}
              {r.correct ? t.correct : t.incorrect}
              {!r.correct && r.total > 1 && <span className="text-sm font-semibold">({r.correctCount}/{r.total} {t.partial})</span>}
            </p>
            {!r.correct && <div className="mt-2 text-sm"><CorrectAnswer q={q} locale={locale} /></div>}
            <p className="mt-3 text-sm leading-[1.8]"><b>{t.explanation}:</b> {tr(q.explanation, locale)}</p>
            {link && <Link href={`/articles/${link}`} className="mt-2 inline-flex min-h-11 items-center font-bold underline underline-offset-4">{t.relatedArticle} →</Link>}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        {!checked ? (
          <Button onClick={check} disabled={!canCheck}>{t.check}</Button>
        ) : (
          <Button onClick={advance}>{isLast ? t.finish : t.next}</Button>
        )}
      </div>
    </section>
  );
}
