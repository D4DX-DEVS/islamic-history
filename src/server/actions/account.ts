"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { signOut } from "@/auth";
import { db } from "@/lib/db";
import { changePassword, deleteAccount } from "../auth-core";
import { getCurrentUser } from "../session";
import { rateLimit } from "../rate-limit";
import { settingsSchema } from "@/lib/settings-schema";

type Res<T = object> = ({ ok: true } & T) | { ok: false; code: string };
const NEED_LOGIN = { ok: false as const, code: "SIGN_IN_REQUIRED" };

const profileSchema = z.object({ name: z.string().trim().min(2).max(60), language: z.enum(["ml", "en"]) });
export async function updateProfile(input: unknown): Promise<Res> {
  const u = await getCurrentUser();
  if (!u) return NEED_LOGIN;
  const p = profileSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  await db.user.update({ where: { id: u.id }, data: { name: p.data.name, language: p.data.language } });
  (await cookies()).set("lang", p.data.language, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveSettings(input: unknown): Promise<Res> {
  const u = await getCurrentUser();
  if (!u) return NEED_LOGIN;
  const p = settingsSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  await db.user.update({ where: { id: u.id }, data: { settings: p.data } });
  return { ok: true };
}

export async function changeMyPassword(input: { current: string; next: string }): Promise<Res> {
  const u = await getCurrentUser();
  if (!u) return NEED_LOGIN;
  const r = await changePassword({ userId: u.id, current: input.current, next: input.next });
  if (r.ok) await signOut({ redirectTo: "/sign-in" }); // sessions were revoked; sign in again
  return r.ok ? { ok: true } : { ok: false, code: r.code };
}

export async function deleteMyAccount(input: { password?: string; confirmPhrase?: string }): Promise<Res> {
  const u = await getCurrentUser();
  if (!u) return NEED_LOGIN;
  const r = await deleteAccount({ userId: u.id, ...input });
  if (!r.ok) return { ok: false, code: r.code };
  await signOut({ redirectTo: "/" });
  return { ok: true };
}

// ── bookmarks (FR-55) ──
const bookmarkSchema = z.object({ target: z.enum(["ARTICLE", "PERSON", "EVENT", "PLACE"]), slug: z.string().min(1).max(200) });
export async function toggleBookmark(input: unknown): Promise<Res<{ bookmarked: boolean }>> {
  const u = await getCurrentUser();
  if (!u) return NEED_LOGIN;
  const p = bookmarkSchema.safeParse(input);
  if (!p.success) return { ok: false, code: "INVALID" };
  const { target, slug } = p.data;
  const col = { ARTICLE: "articleId", PERSON: "personId", EVENT: "eventId", PLACE: "placeId" } as const;
  const ent =
    target === "ARTICLE" ? await db.article.findFirst({ where: { slug, status: "PUBLISHED" }, select: { id: true } })
    : target === "PERSON" ? await db.person.findUnique({ where: { slug }, select: { id: true } })
    : target === "EVENT" ? await db.event.findUnique({ where: { slug }, select: { id: true } })
    : await db.place.findUnique({ where: { slug }, select: { id: true } });
  if (!ent) return { ok: false, code: "NOT_FOUND" };
  const where = { userId: u.id, [col[target]]: ent.id };
  const existing = await db.bookmark.findFirst({ where });
  if (existing) { await db.bookmark.delete({ where: { id: existing.id } }); revalidatePath("/library"); return { ok: true, bookmarked: false }; }
  await db.bookmark.create({ data: { userId: u.id, target, [col[target]]: ent.id } });
  revalidatePath("/library");
  return { ok: true, bookmarked: true };
}

// ── article rating (FR-76) ──
export async function rateArticle(input: { slug: string; helpful: boolean }): Promise<Res> {
  const u = await getCurrentUser();
  if (!u) return NEED_LOGIN;
  if (!rateLimit(`rate-article:${u.id}`, 60, 60_000)) return { ok: false, code: "RATE_LIMITED" };
  const a = await db.article.findFirst({ where: { slug: String(input.slug), status: "PUBLISHED" }, select: { id: true } });
  if (!a) return { ok: false, code: "NOT_FOUND" };
  await db.articleRating.upsert({ where: { userId_articleId: { userId: u.id, articleId: a.id } }, update: { helpful: !!input.helpful }, create: { userId: u.id, articleId: a.id, helpful: !!input.helpful } });
  return { ok: true };
}

// ── quiz attempts (FR-50). NOTE: the score is self-reported by the client (scoring runs in the browser), clamped here to 0..total.
// Fine for personal progress; before leaderboards / certificates (Phase 3) answers must be sent and re-scored on the server. ──
export async function saveQuizAttempt(input: { quizSlug: string; score: number; total: number }): Promise<Res> {
  const u = await getCurrentUser();
  if (!u) return NEED_LOGIN;
  if (!rateLimit(`quiz-attempt:${u.id}`, 60, 60_000)) return { ok: false, code: "RATE_LIMITED" };
  const quiz = await db.quiz.findFirst({ where: { slug: input.quizSlug, published: true }, include: { _count: { select: { questions: true } } } });
  if (!quiz) return { ok: false, code: "NOT_FOUND" };
  const total = quiz._count.questions;
  const score = Math.max(0, Math.min(total, Math.trunc(input.score)));
  if (input.total !== total) return { ok: false, code: "INVALID" };
  await db.quizAttempt.create({ data: { userId: u.id, quizId: quiz.id, score, total, answers: {} } });
  return { ok: true };
}
