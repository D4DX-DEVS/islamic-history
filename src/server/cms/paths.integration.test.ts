import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// guard.ts pulls in next-auth via session.ts, which cannot load outside Next; the core functions never call it.
vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));

import { db } from "@/lib/db";
import { getPath } from "@/lib/content/repo";
import type { PathInput } from "@/components/admin/paths/schema";
import { deletePath, getPathForEdit, listPathsAdmin, savePath } from "./paths";
import type { CmsActor } from "./guard";

const RUN = `ITPATH${Date.now()}`;
let editor: CmsActor, publisher: CmsActor;
let pubArticle: { id: string; slug: string }, draftArticle: { id: string }, quiz: { id: string; slug: string };
const ids: string[] = [];

const input = (items: PathInput["items"], over: Partial<PathInput> = {}): PathInput => ({
  titleMl: `${RUN} പഥം`, titleEn: `${RUN} path`, descriptionMl: "വിവരണം", descriptionEn: "", certificate: true, featured: false, published: true, items, ...over,
});

beforeAll(async () => {
  const get = async (n: string) => { const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@local.test` } }); return { id: u.id, role: u.adminRole! }; };
  editor = await get("editor");
  publisher = await get("publisher");
  pubArticle = await db.article.findFirstOrThrow({ where: { status: "PUBLISHED" }, select: { id: true, slug: true } });
  const era = await db.era.findFirstOrThrow();
  draftArticle = await db.article.create({ data: { slug: `${RUN.toLowerCase()}-draft`, eraId: era.id, isDemo: true, status: "DRAFT" } });
  quiz = await db.quiz.create({ data: { slug: `${RUN.toLowerCase()}-q`, titleMl: `${RUN} ക്വിസ്`, isDemo: true } });
});
afterAll(async () => {
  await db.learningPath.deleteMany({ where: { titleMl: { startsWith: RUN } } });
  await db.quiz.deleteMany({ where: { titleMl: { startsWith: RUN } } });
  await db.article.deleteMany({ where: { slug: `${RUN.toLowerCase()}-draft` } });
  await db.auditLog.deleteMany({ where: { entity: "LearningPath", entityId: { in: ids } } });
  await db.$disconnect();
});

describe("learning path CMS", () => {
  it("denies roles without quiz.manage", async () => {
    expect(await savePath(publisher, input([]))).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });

  it("validates: title, duplicates, unpublished article, unknown quiz", async () => {
    expect(await savePath(editor, input([], { titleMl: "" }))).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await savePath(editor, input([{ kind: "quiz", refId: quiz.id }, { kind: "quiz", refId: quiz.id }]))).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await savePath(editor, input([{ kind: "article", refId: draftArticle.id }]))).toMatchObject({ ok: false, code: "VALIDATION", error: "Only published articles can be added to a learning path." });
    expect(await savePath(editor, input([{ kind: "quiz", refId: "missing" }]))).toMatchObject({ ok: false, code: "VALIDATION" });
  });

  it("saves ordered items with contiguous sortOrder, audits, and round-trips through repo.getPath", async () => {
    const r = await savePath(editor, input([{ kind: "quiz", refId: quiz.id }, { kind: "article", refId: pubArticle.id }]));
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return;
    ids.push(r.id);
    const rows = await db.learningPathItem.findMany({ where: { pathId: r.id }, orderBy: { sortOrder: "asc" } });
    expect(rows.map((x) => x.sortOrder)).toEqual([0, 1]);
    expect(await db.auditLog.count({ where: { entity: "LearningPath", entityId: r.id, action: "path.create" } })).toBe(1);
    const pub = await getPath(r.slug);
    expect(pub).toMatchObject({
      title: { ml: `${RUN} പഥം`, en: `${RUN} path` }, description: { ml: "വിവരണം", en: "വിവരണം" }, certificate: true, featured: false, itemCount: 2,
      items: [{ kind: "quiz", slug: quiz.slug }, { kind: "article", slug: pubArticle.slug }],
    });
  });

  it("reorders / removes while keeping item ids stable and numbering contiguous", async () => {
    const id = ids[0];
    const before = await db.learningPathItem.findMany({ where: { pathId: id } });
    const loaded = (await getPathForEdit(id))!;
    const r = await savePath(editor, { ...loaded.path, items: [...loaded.path.items].reverse(), featured: true });
    expect(r.ok).toBe(true);
    const after = await db.learningPathItem.findMany({ where: { pathId: id }, orderBy: { sortOrder: "asc" } });
    expect(after.map((x) => x.sortOrder)).toEqual([0, 1]);
    expect(after.map((x) => !!x.articleId)).toEqual([true, false]);
    expect(new Set(after.map((x) => x.id))).toEqual(new Set(before.map((x) => x.id)));
    await savePath(editor, { ...loaded.path, items: [{ kind: "quiz", refId: quiz.id }] });
    expect(await db.learningPathItem.count({ where: { pathId: id } })).toBe(1);
  });

  it("lists and deletes with permission + audit", async () => {
    expect((await listPathsAdmin({ q: RUN })).total).toBe(1);
    expect(await deletePath(publisher, ids[0])).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await deletePath(editor, ids[0])).toEqual({ ok: true });
    expect(await db.auditLog.count({ where: { entityId: ids[0], action: "path.delete" } })).toBe(1);
  });
});
