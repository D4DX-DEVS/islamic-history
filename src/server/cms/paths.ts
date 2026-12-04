import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { pathSchema, type PathInput } from "@/components/admin/paths/schema";
import { cmsFail, writeAudit, type CmsActor, type CmsResult } from "./guard";
import { uniqueSlug } from "./quizzes";

// Learning-path CMS core (FR-95/96 scope: ordered article + quiz items).
const PAGE_SIZE = 20;
const nn = (s: string) => (s.trim() ? s.trim() : null);
const deny = (a: CmsActor) => (can(a.role, "quiz.manage") ? null : cmsFail("FORBIDDEN", "You do not have permission to manage learning paths."));
const key = (i: { kind: string; refId: string }) => `${i.kind}:${i.refId}`;

export async function listPathsAdmin(p: { q?: string; published?: "yes" | "no"; page?: number }) {
  const q = p.q?.trim();
  const where: Prisma.LearningPathWhereInput = {
    ...(p.published ? { published: p.published === "yes" } : {}),
    ...(q ? { OR: [{ titleMl: { contains: q, mode: "insensitive" } }, { titleEn: { contains: q, mode: "insensitive" } }, { slug: { contains: q, mode: "insensitive" } }] } : {}),
  };
  const page = Math.max(1, p.page ?? 1);
  const [total, rows] = await Promise.all([
    db.learningPath.count({ where }),
    db.learningPath.findMany({ where, orderBy: { titleMl: "asc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { _count: { select: { items: true } } } }),
  ]);
  return { items: rows.map((r) => ({ id: r.id, slug: r.slug, titleMl: r.titleMl, titleEn: r.titleEn, published: r.published, featured: r.featured, certificate: r.certificate, isDemo: r.isDemo, itemCount: r._count.items })), total, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export type PathItemView = { kind: "article" | "quiz"; refId: string; label: string; note?: string };
export async function getPathForEdit(id: string): Promise<{ path: PathInput; slug: string; isDemo: boolean; items: PathItemView[] } | null> {
  const p = await db.learningPath.findUnique({
    where: { id },
    include: { items: { orderBy: { sortOrder: "asc" }, include: { article: { select: { id: true, slug: true, status: true, translations: { select: { lang: true, title: true } } } }, quiz: { select: { id: true, slug: true, titleMl: true, titleEn: true } } } } },
  });
  if (!p) return null;
  const items: PathItemView[] = p.items.flatMap((i): PathItemView[] =>
    i.article ? [{ kind: "article", refId: i.article.id, label: i.article.translations.find((t) => t.lang === "en")?.title || i.article.translations.find((t) => t.lang === "ml")?.title || i.article.slug, note: i.article.status === "PUBLISHED" ? undefined : `Article is ${i.article.status.toLowerCase()} - hidden from learners` }]
    : i.quiz ? [{ kind: "quiz", refId: i.quiz.id, label: i.quiz.titleEn || i.quiz.titleMl }] : []);
  return {
    slug: p.slug, isDemo: p.isDemo, items,
    path: { id: p.id, titleMl: p.titleMl, titleEn: p.titleEn ?? "", descriptionMl: p.descriptionMl ?? "", descriptionEn: p.descriptionEn ?? "", certificate: p.certificate, featured: p.featured, published: p.published, items: items.map(({ kind, refId }) => ({ kind, refId })) },
  };
}

export async function savePath(actor: CmsActor, raw: unknown): Promise<CmsResult<{ id: string; slug: string }>> {
  const d = deny(actor);
  if (d) return d;
  const p = pathSchema.safeParse(raw);
  if (!p.success) return cmsFail("VALIDATION", p.error.issues[0]?.message ?? "Invalid learning path.");
  const v = p.data;
  const dupes = new Set<string>();
  for (const i of v.items) { if (dupes.has(key(i))) return cmsFail("VALIDATION", "The same item is listed twice."); dupes.add(key(i)); }

  const existing = v.id ? await db.learningPath.findUnique({ where: { id: v.id }, include: { items: true } }) : null;
  if (v.id && !existing) return cmsFail("NOT_FOUND", "Learning path not found.");
  const have = new Map((existing?.items ?? []).map((i) => [i.articleId ? `article:${i.articleId}` : `quiz:${i.quizId}`, i.id]));

  // Only PUBLISHED articles may be newly added (items already in the path are left alone); quizzes must exist.
  const fresh = v.items.filter((i) => !have.has(key(i)));
  const artIds = fresh.filter((i) => i.kind === "article").map((i) => i.refId);
  if (artIds.length) {
    const ok = await db.article.count({ where: { id: { in: artIds }, status: "PUBLISHED" } });
    if (ok !== artIds.length) return cmsFail("VALIDATION", "Only published articles can be added to a learning path.");
  }
  const quizIds = fresh.filter((i) => i.kind === "quiz").map((i) => i.refId);
  if (quizIds.length && (await db.quiz.count({ where: { id: { in: quizIds } } })) !== quizIds.length) return cmsFail("VALIDATION", "A selected quiz does not exist.");

  const slug = existing?.slug ?? (await uniqueSlug(v.titleEn, async (s) => !!(await db.learningPath.findUnique({ where: { slug: s }, select: { id: true } })), `path-${randomBytes(3).toString("hex")}`));
  const id = await db.$transaction(async (tx) => {
    const data = { titleMl: v.titleMl.trim(), titleEn: nn(v.titleEn), descriptionMl: nn(v.descriptionMl), descriptionEn: nn(v.descriptionEn), certificate: v.certificate, featured: v.featured, published: v.published };
    const row = existing ? await tx.learningPath.update({ where: { id: existing.id }, data }) : await tx.learningPath.create({ data: { ...data, slug } });
    // Keep existing item rows (learner progress stores their ids); drop removed ones, create new ones, then renumber 0..n-1.
    await tx.learningPathItem.deleteMany({ where: { pathId: row.id, id: { notIn: v.items.map((i) => have.get(key(i))).filter((x): x is string => !!x) } } });
    for (const [n, i] of v.items.entries()) {
      const itemId = have.get(key(i));
      if (itemId) await tx.learningPathItem.update({ where: { id: itemId }, data: { sortOrder: n } });
      else await tx.learningPathItem.create({ data: { pathId: row.id, sortOrder: n, ...(i.kind === "article" ? { articleId: i.refId } : { quizId: i.refId }) } });
    }
    return row.id;
  });
  await writeAudit(actor, existing ? "path.update" : "path.create", "LearningPath", id, { slug, items: v.items.length, published: v.published });
  return { ok: true, id, slug };
}

export async function deletePath(actor: CmsActor, id: string): Promise<CmsResult> {
  const d = deny(actor);
  if (d) return d;
  const p = await db.learningPath.findUnique({ where: { id }, select: { slug: true } });
  if (!p) return cmsFail("NOT_FOUND", "Learning path not found.");
  await db.learningPath.delete({ where: { id } }); // cascades items and learner progress rows
  await writeAudit(actor, "path.delete", "LearningPath", id, { slug: p.slug });
  return { ok: true };
}

/** Candidates for the searchable item picker: published articles and all quizzes. */
export async function pathPickerOptions() {
  const [articles, quizzes] = await Promise.all([
    db.article.findMany({ where: { status: "PUBLISHED" }, orderBy: { slug: "asc" }, take: 1000, select: { id: true, slug: true, translations: { select: { lang: true, title: true } } } }),
    db.quiz.findMany({ orderBy: { titleMl: "asc" }, take: 1000, select: { id: true, titleMl: true, titleEn: true } }),
  ]);
  return [
    ...articles.map((a) => ({ kind: "article" as const, refId: a.id, label: a.translations.find((t) => t.lang === "en")?.title || a.translations.find((t) => t.lang === "ml")?.title || a.slug })),
    ...quizzes.map((z) => ({ kind: "quiz" as const, refId: z.id, label: z.titleEn || z.titleMl })),
  ];
}
