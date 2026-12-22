import type { Metadata } from "next";
import { getFlags } from "@/lib/flags";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-reader";
import { tr } from "@/lib/content/types";
import { getQuiz } from "@/lib/content/repo";
import { DemoBadge } from "@/components/content/demo-badge";
import { getCurrentUser } from "@/server/session";
import { QuizPlayer } from "@/components/quiz/quiz-player";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [quiz, { locale }] = await Promise.all([getQuiz(slug), getMessages()]);
  return quiz ? { title: tr(quiz.title, locale) } : { title: "കണ്ടെത്തിയില്ല" };
}

export default async function QuizPage({ params }: Props) {
  if (!(await getFlags()).featureQuizzes) notFound();
  const { slug } = await params;
  const quiz = await getQuiz(slug);
  if (!quiz) notFound();
  const { locale } = await getMessages();
  const t = S[locale].quiz;
  const signedIn = !!(await getCurrentUser());
  return (
    <div className="pb-16">
      <Link href="/quizzes" className="inline-flex min-h-11 items-center font-semibold text-brown-500 underline-offset-4 hover:underline">← {t.back}</Link>
      <div className="mx-auto mb-6 mt-2 flex max-w-[720px] flex-wrap items-center gap-3">
        <h1 className="font-head text-[color:var(--heading)] text-3xl font-bold leading-snug">{tr(quiz.title, locale)}</h1>
        {quiz.demo && <DemoBadge />}
      </div>
      <QuizPlayer quiz={quiz} locale={locale} signedIn={signedIn} />
    </div>
  );
}
