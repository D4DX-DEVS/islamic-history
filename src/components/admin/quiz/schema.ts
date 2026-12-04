import { z } from "zod";
import type { Question, Quiz } from "@/lib/content/types";

// Shared (client + server) quiz validation. Pure: no server imports. The server re-validates everything.
export const QUESTION_TYPES = ["MCQ", "TRUE_FALSE", "MATCH_PAIRS", "ORDER_EVENTS"] as const;
export const TYPE_LABEL: Record<(typeof QUESTION_TYPES)[number], string> = {
  MCQ: "Multiple choice", TRUE_FALSE: "True / False", MATCH_PAIRS: "Match the pairs", ORDER_EVENTS: "Order the events",
};
export const LIMITS = { mcq: [2, 6], pairs: [2, 8], order: [3, 8] } as const;
export const TF_LABELS = { true: { ml: "ശരി", en: "True" }, false: { ml: "തെറ്റ്", en: "False" } } as const;

const ml = (label: string) => z.string().trim().min(1, `${label} (Malayalam) is required`).max(1000);
const en = z.string().trim().max(1000);
const textPair = z.object({ ml: z.string().trim().max(1000), en }); // required-ness is checked per question type below
const pair = z.object({ leftMl: z.string().trim().max(1000), leftEn: en, rightMl: z.string().trim().max(1000), rightEn: en });

export const questionSchema = z
  .object({
    id: z.string().optional(),
    type: z.enum(QUESTION_TYPES),
    promptMl: ml("Prompt"),
    promptEn: en,
    explanationMl: z.string().trim().max(2000),
    explanationEn: z.string().trim().max(2000),
    linkArticleId: z.string(), // "" = none
    options: z.array(textPair), // MCQ
    correctIndex: z.number().int(),
    tfCorrect: z.boolean(), // TRUE_FALSE
    pairs: z.array(pair), // MATCH_PAIRS
    items: z.array(textPair), // ORDER_EVENTS, in CORRECT order
  })
  .superRefine((q, ctx) => {
    const bad = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });
    const count = (arr: unknown[], [min, max]: readonly [number, number], path: string, what: string) => {
      if (arr.length < min || arr.length > max) bad([path], `${what}: between ${min} and ${max} are required`);
    };
    if (q.type === "MCQ") {
      count(q.options, LIMITS.mcq, "options", "Options");
      q.options.forEach((o, i) => { if (!o.ml.trim()) bad(["options", i, "ml"], "Option text (Malayalam) is required"); });
      if (q.correctIndex < 0 || q.correctIndex >= q.options.length) bad(["correctIndex"], "Mark exactly one option as correct");
    } else if (q.type === "MATCH_PAIRS") {
      count(q.pairs, LIMITS.pairs, "pairs", "Pairs");
      q.pairs.forEach((p, i) => {
        if (!p.leftMl.trim()) bad(["pairs", i, "leftMl"], "Left item is required");
        if (!p.rightMl.trim()) bad(["pairs", i, "rightMl"], "Right item is required");
      });
    } else if (q.type === "ORDER_EVENTS") {
      count(q.items, LIMITS.order, "items", "Items");
      q.items.forEach((o, i) => { if (!o.ml.trim()) bad(["items", i, "ml"], "Item text (Malayalam) is required"); });
    }
  });

export const quizSchema = z.object({
  id: z.string().optional(),
  titleMl: ml("Title"),
  titleEn: en,
  articleId: z.string(), // "" = none
  published: z.boolean(),
  questions: z.array(questionSchema).max(100, "At most 100 questions"),
});
export type QuizInput = z.infer<typeof quizSchema>;
export type QuestionInput = z.infer<typeof questionSchema>;

export const blankQuestion = (type: QuestionInput["type"] = "MCQ"): QuestionInput => ({
  type, promptMl: "", promptEn: "", explanationMl: "", explanationEn: "", linkArticleId: "",
  options: [{ ml: "", en: "" }, { ml: "", en: "" }], correctIndex: 0, tfCorrect: true,
  pairs: [{ leftMl: "", leftEn: "", rightMl: "", rightEn: "" }, { leftMl: "", leftEn: "", rightMl: "", rightEn: "" }],
  items: [{ ml: "", en: "" }, { ml: "", en: "" }, { ml: "", en: "" }],
});

// Same fallback rule as src/lib/content/repo.ts `l()`: missing English falls back to Malayalam.
const l = (m: string, e: string) => ({ ml: m, en: e || m });

/** Builds the exact public `Quiz` shape (what getQuiz returns) from editor data, for the Preview and the round-trip test. */
export function toPublicQuiz(input: QuizInput, opts: { slug?: string; articleSlugById?: Record<string, string> } = {}): Quiz {
  const slugOf = (id: string) => (id ? opts.articleSlugById?.[id] : undefined);
  const questions: Question[] = input.questions.map((q, n) => {
    const base = { id: q.id ?? `preview-${n}`, prompt: l(q.promptMl, q.promptEn), explanation: l(q.explanationMl, q.explanationEn), articleSlug: slugOf(q.linkArticleId) };
    switch (q.type) {
      case "MCQ": return { ...base, type: "MCQ", options: q.options.map((o, i) => ({ id: `preview-${n}-${i}`, text: l(o.ml, o.en) })), correct: `preview-${n}-${q.correctIndex}` };
      case "TRUE_FALSE": return { ...base, type: "TRUE_FALSE", correct: q.tfCorrect };
      case "MATCH_PAIRS": return { ...base, type: "MATCH_PAIRS", pairs: q.pairs.map((p) => ({ left: l(p.leftMl, p.leftEn), right: l(p.rightMl, p.rightEn) })) };
      default: return { ...base, type: "ORDER_EVENTS", items: q.items.map((o) => l(o.ml, o.en)) };
    }
  });
  return { slug: opts.slug ?? "preview", title: l(input.titleMl, input.titleEn), articleSlug: slugOf(input.articleId), questions };
}
