import "server-only";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/session";
import type { L10n } from "./types";

export type BookmarkTargetKind = "ARTICLE" | "PERSON" | "EVENT" | "PLACE";
export type BookmarkItem = { id: string; target: BookmarkTargetKind; slug: string; title: L10n; href: string; createdAt: Date };
export type QuizAttemptItem = { id: string; quizSlug: string; title: L10n; score: number; total: number; createdAt: Date };

const l = (ml?: string | null, en?: string | null): L10n => ({ ml: ml || en || "", en: en || ml || "" });

export async function isBookmarked(target: BookmarkTargetKind, slug: string): Promise<boolean> {
  const u = await getCurrentUser();
  if (!u) return false;
  const where =
    target === "ARTICLE" ? { article: { slug } }
    : target === "PERSON" ? { person: { slug } }
    : target === "EVENT" ? { event: { slug } }
    : { place: { slug } };
  return (await db.bookmark.count({ where: { userId: u.id, target, ...where } })) > 0;
}

export async function getMyBookmarks(): Promise<BookmarkItem[]> {
  const u = await getCurrentUser();
  if (!u) return [];
  const rows = await db.bookmark.findMany({
    where: { userId: u.id },
    orderBy: { createdAt: "desc" },
    include: {
      article: { select: { slug: true, translations: { select: { lang: true, title: true } } } },
      person: { select: { slug: true, nameMl: true, nameEn: true } },
      event: { select: { slug: true, nameMl: true, nameEn: true } },
      place: { select: { slug: true, nameMl: true, nameEn: true } },
    },
  });
  const out: BookmarkItem[] = [];
  for (const b of rows) {
    if (b.target === "ARTICLE" && b.article) {
      const tl = b.article.translations;
      out.push({ id: b.id, target: "ARTICLE", slug: b.article.slug, title: l(tl.find((t) => t.lang === "ml")?.title, tl.find((t) => t.lang === "en")?.title), href: `/articles/${b.article.slug}`, createdAt: b.createdAt });
    } else if (b.target === "PERSON" && b.person) out.push({ id: b.id, target: "PERSON", slug: b.person.slug, title: l(b.person.nameMl, b.person.nameEn), href: `/people/${b.person.slug}`, createdAt: b.createdAt });
    else if (b.target === "EVENT" && b.event) out.push({ id: b.id, target: "EVENT", slug: b.event.slug, title: l(b.event.nameMl, b.event.nameEn), href: `/events/${b.event.slug}`, createdAt: b.createdAt });
    else if (b.target === "PLACE" && b.place) out.push({ id: b.id, target: "PLACE", slug: b.place.slug, title: l(b.place.nameMl, b.place.nameEn), href: `/places/${b.place.slug}`, createdAt: b.createdAt });
  }
  return out;
}

/** true = helpful, false = not helpful, null = not rated (or guest). */
export async function getMyRating(slug: string): Promise<boolean | null> {
  const u = await getCurrentUser();
  if (!u) return null;
  const r = await db.articleRating.findFirst({ where: { userId: u.id, article: { slug } }, select: { helpful: true } });
  return r ? r.helpful : null;
}

export async function getMyQuizAttempts(): Promise<QuizAttemptItem[]> {
  const u = await getCurrentUser();
  if (!u) return [];
  const rows = await db.quizAttempt.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 100, include: { quiz: { select: { slug: true, titleMl: true, titleEn: true } } } });
  return rows.map((a) => ({ id: a.id, quizSlug: a.quiz.slug, title: l(a.quiz.titleMl, a.quiz.titleEn), score: a.score, total: a.total, createdAt: a.createdAt }));
}

// ── Step 8: library data (thin wrappers over src/server/library) ──
export async function getMyHistory() {
  const u = await getCurrentUser();
  if (!u) return [];
  return (await import("@/server/library/history")).listHistory(u.id);
}
export async function getMyLists() {
  const u = await getCurrentUser();
  if (!u) return [];
  return (await import("@/server/library/lists")).getLists(u.id);
}
export async function getMyHighlights() {
  const u = await getCurrentUser();
  if (!u) return [];
  return (await import("@/server/library/highlights")).allHighlights(u.id);
}
export async function getMyContinueReading() {
  const u = await getCurrentUser();
  if (!u) return null;
  return (await import("@/server/library/progress")).getContinueReading(u.id);
}
