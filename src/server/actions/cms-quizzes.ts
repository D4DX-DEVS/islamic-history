"use server";
import { revalidatePath } from "next/cache";
import { withAdmin } from "../cms/guard";
import { deleteQuiz, saveQuiz, setQuizPublished } from "../cms/quizzes";

export async function saveQuizAction(input: unknown) {
  const r = await withAdmin("quiz.manage", (a) => saveQuiz(a, input));
  if (r.ok) { revalidatePath("/admin/quizzes"); revalidatePath("/quizzes"); }
  return r;
}
export async function deleteQuizAction(id: string) {
  const r = await withAdmin("quiz.manage", (a) => deleteQuiz(a, String(id)));
  if (r.ok) { revalidatePath("/admin/quizzes"); revalidatePath("/quizzes"); }
  return r;
}
export async function setQuizPublishedAction(id: string, published: boolean) {
  const r = await withAdmin("quiz.manage", (a) => setQuizPublished(a, String(id), !!published));
  if (r.ok) { revalidatePath("/admin/quizzes"); revalidatePath("/quizzes"); }
  return r;
}
