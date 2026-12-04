import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/session";
import { articleOptions, getQuizForEdit } from "@/server/cms/quizzes";
import { QuizEditor } from "@/components/admin/quiz/quiz-editor";
import { blankQuestion } from "@/components/admin/quiz/schema";

export const metadata: Metadata = { title: "Edit quiz" };

export default async function QuizEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("quiz.manage");
  const { id } = await params;
  const loaded = id === "new" ? null : await getQuizForEdit(id);
  if (id !== "new" && !loaded) notFound();
  const articles = await articleOptions();
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/quizzes" className="text-brown-500 underline underline-offset-4">Quizzes</Link> / {loaded ? loaded.slug : "New"}</p>
      <h1 className="mb-4 text-[28px] font-bold text-brown">{loaded ? "Edit quiz" : "New quiz"}</h1>
      <QuizEditor
        articles={articles}
        isDemo={loaded?.isDemo ?? false}
        initial={loaded?.quiz ?? { titleMl: "", titleEn: "", articleId: "", published: false, questions: [blankQuestion("MCQ")] }}
      />
    </>
  );
}
