import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "./rate-limit";

// Server-side validation is authoritative; client forms validate for UX only.
export const feedbackInput = z.object({
  kind: z.enum(["ERROR_FACT", "ERROR_SPELLING", "ERROR_TRANSLATION", "ERROR_MEDIA", "TOPIC_SUGGESTION", "GENERAL"]),
  articleSlug: z.string().trim().max(200).optional(),
  selectedText: z.string().trim().max(1000).optional(),
  comment: z.string().trim().min(10, "comment_short").max(2000, "comment_long"),
  contactName: z.string().trim().min(2).max(60).optional(),
  contactEmail: z.string().trim().email().max(200).optional(),
  website: z.string().max(500).optional(), // honeypot: real users leave it empty; non-empty = bot (handled in createFeedback)
});
export type FeedbackInput = z.infer<typeof feedbackInput>;
export type FeedbackResult = { ok: true } | { ok: false; code: "INVALID" | "RATE_LIMITED" | "SERVER"; message: string };

export async function createFeedback(raw: unknown, ctx: { ip: string; userId?: string | null }): Promise<FeedbackResult> {
  const parsed = feedbackInput.safeParse(raw);
  if (!parsed.success) return { ok: false, code: "INVALID", message: parsed.error.issues[0]?.message ?? "invalid" };
  if (parsed.data.website) return { ok: true }; // bot: pretend success, store nothing
  if (!rateLimit(`feedback:${ctx.ip}`, 5, 10 * 60_000)) return { ok: false, code: "RATE_LIMITED", message: "Too many submissions. Try again later." };
  try {
    const article = parsed.data.articleSlug ? await db.article.findUnique({ where: { slug: parsed.data.articleSlug }, select: { id: true } }) : null;
    await db.feedback.create({
      data: {
        kind: parsed.data.kind, comment: parsed.data.comment, selectedText: parsed.data.selectedText, articleId: article?.id,
        contactName: parsed.data.contactName, contactEmail: parsed.data.contactEmail, userId: ctx.userId ?? undefined,
      },
    });
    return { ok: true };
  } catch (e) {
    console.error("createFeedback failed", e);
    return { ok: false, code: "SERVER", message: "Could not save. Please try again." };
  }
}
