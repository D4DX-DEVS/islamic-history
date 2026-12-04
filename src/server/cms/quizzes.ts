import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { quizSchema, TF_LABELS, type QuestionInput, type QuizInput } from "@/components/admin/quiz/schema";
import { cmsFail, writeAudit, type CmsActor, type CmsResult } from "./guard";

// Quiz CMS core (FR-94). Plain functions taking an actor; server actions are thin wrappers.
const PAGE_SIZE = 20;
const nn = (s: string | undefined) => (s && s.trim() ? s.trim() : null);
const deny = (a: CmsActor) => (can(a.role, "quiz.manage") ? null : cmsFail("FORBIDDEN", "You do not have permission to manage quizzes."));

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
export async function uniqueSlug(base: string, exists: (slug: string) => Promise<boolean>, fallback: string) {
  const root = slugify(base) || fallback;
  for (let i = 0; i < 8; i++) {
    const s = i === 0 ? root : `${root}-${randomBytes(2).toString("hex")}`;
    if (!(await exists(s))) return s;
  }
  return `${root}-${randomBytes(6).toString("hex")}`;
}

export type QuizListRow = { id: string; slug: string; titleMl: string; titleEn: string | null; published: boolean; isDemo: boolean; questionCount: number; articleSlug: string | null };
export async function listQuizzesAdmin(p: { q?: string; published?: "yes" | "no"; page?: number }) {
  const where: Prisma.QuizWhereInput = {
    ...(p.published ? { published: p.published === "yes" } : {}),
    ...(p.q?.trim() ? { OR: [{ titleMl: { contains: p.q.trim(), mode: "insensitive" } }, { titleEn: { contains: p.q.trim(), mode: "insensitive" } }, { slug: { contains: p.q.trim(), mode: "insensitive" } }] } : {}),
  };
  const page = Math.max(1, p.page ?? 1);
  const [total, rows] = await Promise.all([
    db.quiz.count({ where }),
    db.quiz.findMany({ where, orderBy: { titleMl: "asc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { _count: { select: { questions: true } }, article: { select: { slug: true } } } }),
  ]);
  const items: QuizListRow[] = rows.map((r) => ({ id: r.id, slug: r.slug, titleMl: r.titleMl, titleEn: r.titleEn, published: r.published, isDemo: r.isDemo, questionCount: r._count.questions, articleSlug: r.article?.slug ?? null }));
  return { items, total, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Loads a quiz in the editor's shape (round-trips with saveQuiz). */
export async function getQuizForEdit(id: string): Promise<{ quiz: QuizInput; slug: string; isDemo: boolean } | null> {
  const z = await db.quiz.findUnique({ where: { id }, include: { questions: { orderBy: { sortOrder: "asc" }, include: { answers: { orderBy: { sortOrder: "asc" } } } } } });
  if (!z) return null;
  const questions: QuestionInput[] = z.questions.map((q) => {
    const a = q.answers;
    return {
      id: q.id, type: q.type, promptMl: q.promptMl, promptEn: q.promptEn ?? "", explanationMl: q.explanationMl ?? "", explanationEn: q.explanationEn ?? "", linkArticleId: q.linkArticleId ?? "",
      options: q.type === "MCQ" ? a.map((x) => ({ ml: x.textMl, en: x.textEn ?? "" })) : [{ ml: "", en: "" }, { ml: "", en: "" }],
      correctIndex: Math.max(0, a.findIndex((x) => x.isCorrect)),
      tfCorrect: q.type === "TRUE_FALSE" ? (a[0]?.isCorrect ?? true) : true,
      pairs: q.type === "MATCH_PAIRS" ? a.map((x) => ({ leftMl: x.textMl, leftEn: x.textEn ?? "", rightMl: x.matchMl ?? "", rightEn: x.matchEn ?? "" })) : [{ leftMl: "", leftEn: "", rightMl: "", rightEn: "" }, { leftMl: "", leftEn: "", rightMl: "", rightEn: "" }],
      items: q.type === "ORDER_EVENTS" ? a.map((x) => ({ ml: x.textMl, en: x.textEn ?? "" })) : [{ ml: "", en: "" }, { ml: "", en: "" }, { ml: "", en: "" }],
    };
  });
  return { slug: z.slug, isDemo: z.isDemo, quiz: { id: z.id, titleMl: z.titleMl, titleEn: z.titleEn ?? "", articleId: z.articleId ?? "", published: z.published, questions } };
}

function answerRows(q: QuestionInput): Prisma.AnswerCreateWithoutQuestionInput[] {
  switch (q.type) {
    case "MCQ": return q.options.map((o, i) => ({ textMl: o.ml.trim(), textEn: nn(o.en), isCorrect: i === q.correctIndex, sortOrder: i }));
    case "TRUE_FALSE": // row 0 = "True", row 1 = "False" (repo.getQuiz reads answers[0].isCorrect)
      return [
        { textMl: TF_LABELS.true.ml, textEn: TF_LABELS.true.en, isCorrect: q.tfCorrect, sortOrder: 0 },
        { textMl: TF_LABELS.false.ml, textEn: TF_LABELS.false.en, isCorrect: !q.tfCorrect, sortOrder: 1 },
      ];
    case "MATCH_PAIRS": return q.pairs.map((p, i) => ({ textMl: p.leftMl.trim(), textEn: nn(p.leftEn), matchMl: p.rightMl.trim(), matchEn: nn(p.rightEn), isCorrect: false, sortOrder: i }));
    default: return q.items.map((o, i) => ({ textMl: o.ml.trim(), textEn: nn(o.en), isCorrect: false, sortOrder: i }));
  }
}

export async function saveQuiz(actor: CmsActor, raw: unknown): Promise<CmsResult<{ id: string; slug: string }>> {
  const d = deny(actor);
  if (d) return d;
  const p = quizSchema.safeParse(raw);
  if (!p.success) return cmsFail("VALIDATION", p.error.issues[0]?.message ?? "Invalid quiz.");
  const q = p.data;
  if (q.articleId && !(await db.article.findUnique({ where: { id: q.articleId }, select: { id: true } }))) return cmsFail("VALIDATION", "The linked article does not exist.");
  const links = [...new Set(q.questions.map((x) => x.linkArticleId).filter(Boolean))];
  if (links.length && (await db.article.count({ where: { id: { in: links } } })) !== links.length) return cmsFail("VALIDATION", "A question links to an article that does not exist.");

  const existing = q.id ? await db.quiz.findUnique({ where: { id: q.id }, include: { questions: { select: { id: true } } } }) : null;
  if (q.id && !existing) return cmsFail("NOT_FOUND", "Quiz not found.");
  const slug = existing?.slug ?? (await uniqueSlug(q.titleEn || "", async (s) => !!(await db.quiz.findUnique({ where: { slug: s }, select: { id: true } })), `quiz-${randomBytes(3).toString("hex")}`));

  const id = await db.$transaction(async (tx) => {
    const data = { titleMl: q.titleMl.trim(), titleEn: nn(q.titleEn), articleId: q.articleId || null, published: q.published };
    const quiz = existing ? await tx.quiz.update({ where: { id: existing.id }, data }) : await tx.quiz.create({ data: { ...data, slug } });
    const keep = new Set(existing?.questions.map((x) => x.id) ?? []);
    const kept = q.questions.filter((x) => x.id && keep.has(x.id)).map((x) => x.id as string);
    await tx.question.deleteMany({ where: { quizId: quiz.id, id: { notIn: kept } } });
    for (const [i, qq] of q.questions.entries()) {
      const base = { type: qq.type, promptMl: qq.promptMl.trim(), promptEn: nn(qq.promptEn), explanationMl: nn(qq.explanationMl), explanationEn: nn(qq.explanationEn), linkArticleId: qq.linkArticleId || null, sortOrder: i };
      if (qq.id && keep.has(qq.id)) {
        await tx.answer.deleteMany({ where: { questionId: qq.id } });
        await tx.question.update({ where: { id: qq.id }, data: { ...base, answers: { create: answerRows(qq) } } });
      } else await tx.question.create({ data: { ...base, quizId: quiz.id, answers: { create: answerRows(qq) } } });
    }
    return quiz.id;
  });
  await writeAudit(actor, existing ? "quiz.update" : "quiz.create", "Quiz", id, { slug, questions: q.questions.length, published: q.published });
  return { ok: true, id, slug };
}

export async function deleteQuiz(actor: CmsActor, id: string): Promise<CmsResult> {
  const d = deny(actor);
  if (d) return d;
  const z = await db.quiz.findUnique({ where: { id }, select: { slug: true } });
  if (!z) return cmsFail("NOT_FOUND", "Quiz not found.");
  await db.quiz.delete({ where: { id } }); // cascades questions, answers, attempts, learning-path items
  await writeAudit(actor, "quiz.delete", "Quiz", id, { slug: z.slug });
  return { ok: true };
}

export async function setQuizPublished(actor: CmsActor, id: string, published: boolean): Promise<CmsResult> {
  const d = deny(actor);
  if (d) return d;
  if (!(await db.quiz.findUnique({ where: { id }, select: { id: true } }))) return cmsFail("NOT_FOUND", "Quiz not found.");
  await db.quiz.update({ where: { id }, data: { published } });
  await writeAudit(actor, published ? "quiz.publish" : "quiz.unpublish", "Quiz", id);
  return { ok: true };
}

/** Options for the "linked article" selects (any status; the public player only shows links to published articles). */
export async function articleOptions() {
  const rows = await db.article.findMany({ orderBy: { slug: "asc" }, take: 1000, select: { id: true, slug: true, status: true, translations: { select: { lang: true, title: true } } } });
  return rows.map((a) => ({ id: a.id, slug: a.slug, status: a.status, title: a.translations.find((t) => t.lang === "en")?.title || a.translations.find((t) => t.lang === "ml")?.title || a.slug }));
}
