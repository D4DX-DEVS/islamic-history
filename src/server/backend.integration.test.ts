// Integration tests against the real local PostgreSQL (needs `npm run db:up`, migrations applied and `npm run db:seed`).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getArticle, getOnThisDay, listArticles, search } from "@/lib/content/repo";
import { publishDueArticles, restoreVersion, saveArticleContent, schedulePublish, transitionArticle, type Actor } from "./article-workflow";
import { createFeedback } from "./feedback";

const SLUG = `it-test-${Date.now()}`;
let articleId = "";
let editor: Actor, translator: Actor, reviewer: Actor, publisher: Actor, superAdmin: Actor;

async function actor(email: string): Promise<Actor> {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, role: u.adminRole! };
}

beforeAll(async () => {
  [editor, translator, reviewer, publisher] = await Promise.all(["editor", "translator", "reviewer", "publisher"].map((n) => actor(`${n}@local.test`)));
  superAdmin = await actor(process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@local.test");
  const era = await db.era.findFirstOrThrow({ where: { slug: "seerah" } });
  const a = await db.article.create({
    data: { slug: SLUG, eraId: era.id, isDemo: true, translations: { create: [{ lang: "ml", title: "പരീക്ഷണ ലേഖനം", summary: "സാമ്പിൾ", keyPoints: [], body: [{ id: "b1", type: "paragraph", text: { ml: "DEMO", en: "DEMO" } }] }] } },
  });
  articleId = a.id;
});

afterAll(async () => {
  await db.article.deleteMany({ where: { slug: SLUG } });
  await db.feedback.deleteMany({ where: { comment: { startsWith: "IT-TEST" } } });
  await db.auditLog.deleteMany({ where: { entityId: articleId } });
  await db.$disconnect();
});

describe("FR-89/90 editorial workflow (database)", () => {
  it("draft is not publicly visible", async () => {
    expect(await getArticle(SLUG)).toBeNull();
    expect((await listArticles()).some((a) => a.slug === SLUG)).toBe(false);
  });

  it("editor submits for review; publisher cannot publish unapproved content", async () => {
    expect(await transitionArticle({ articleId, to: "IN_REVIEW", actor: editor })).toMatchObject({ ok: true });
    const r = await transitionArticle({ articleId, to: "PUBLISHED", actor: publisher });
    expect(r).toMatchObject({ ok: false, code: "NOT_APPROVED", error: "Content must be approved by a reviewer first." });
    expect((await db.article.findUniqueOrThrow({ where: { id: articleId } })).status).toBe("IN_REVIEW");
  });

  it("super admin cannot approve; only a scholarly reviewer can", async () => {
    expect(await transitionArticle({ articleId, to: "APPROVED", actor: superAdmin })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
    expect(await transitionArticle({ articleId, to: "APPROVED", actor: publisher })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
  });

  it("approval requires at least one source (FRD §9)", async () => {
    expect(await transitionArticle({ articleId, to: "APPROVED", actor: reviewer })).toMatchObject({ ok: false, code: "MISSING_SOURCES" });
  });

  it("changes requested needs a comment and stores it", async () => {
    expect(await transitionArticle({ articleId, to: "CHANGES_REQUESTED", actor: reviewer })).toMatchObject({ ok: false, code: "COMMENT_REQUIRED" });
    expect(await transitionArticle({ articleId, to: "CHANGES_REQUESTED", actor: reviewer, comment: "Add page numbers", anchor: "b1" })).toMatchObject({ ok: true });
    const rev = await db.articleReview.findFirstOrThrow({ where: { articleId, verdict: "CHANGES_REQUESTED" } });
    expect(rev).toMatchObject({ body: "Add page numbers", anchor: "b1" });
    expect(await transitionArticle({ articleId, to: "IN_REVIEW", actor: editor })).toMatchObject({ ok: true });
  });

  it("approve with a source, then publisher publishes; label derives from the approval record", async () => {
    const ref = await db.reference.create({ data: { kind: "BOOK", title: "IT-TEST source (not real)" } });
    await db.articleReference.create({ data: { articleId, referenceId: ref.id } });
    expect(await transitionArticle({ articleId, to: "APPROVED", actor: reviewer })).toMatchObject({ ok: true });
    expect(await transitionArticle({ articleId, to: "PUBLISHED", actor: translator })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
    expect(await transitionArticle({ articleId, to: "PUBLISHED", actor: publisher })).toMatchObject({ ok: true });
    const pub = await getArticle(SLUG);
    expect(pub?.slug).toBe(SLUG);
    expect(pub?.reviewedBy?.name).toBe("Demo Reviewer");
    expect(pub?.references).toHaveLength(1);
    await db.reference.deleteMany({ where: { title: "IT-TEST source (not real)" } });
  });

  it("writes an audit trail for every transition", async () => {
    const actions = (await db.auditLog.findMany({ where: { entityId: articleId }, orderBy: { createdAt: "asc" } })).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(["article.in_review", "article.changes_requested", "article.approved", "article.published"]));
  });
});

describe("versions, roles on editing, scheduling", () => {
  it("published article is not editable until moved back to draft", async () => {
    expect(await saveArticleContent({ articleId, lang: "ml", patch: { title: "x" }, actor: editor })).toMatchObject({ ok: false, code: "NOT_EDITABLE" });
    expect(await transitionArticle({ articleId, to: "DRAFT", actor: editor })).toMatchObject({ ok: true });
  });

  it("translator may edit English only; saves create versions; restore works", async () => {
    expect(await saveArticleContent({ articleId, lang: "ml", patch: { title: "മാറ്റം" }, actor: translator })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
    const en = await saveArticleContent({ articleId, lang: "en", patch: { title: "English title" }, actor: translator });
    expect(en).toMatchObject({ ok: true });
    const ml = await saveArticleContent({ articleId, lang: "ml", patch: { title: "പുതിയ ശീർഷകം" }, actor: editor });
    expect(ml.ok && ml.version).toBeGreaterThan(en.ok ? en.version : 0);
    const versions = await db.articleVersion.findMany({ where: { articleId }, orderBy: { version: "asc" } });
    expect(versions.length).toBeGreaterThanOrEqual(2);
    const first = versions[0]!;
    expect(await restoreVersion({ articleId, version: first.version, actor: editor })).toMatchObject({ ok: true });
    const t = await db.articleTranslation.findUniqueOrThrow({ where: { articleId_lang: { articleId, lang: "ml" } } });
    expect(t.title).not.toBe("പുതിയ ശീർഷകം");
  });

  it("scheduling requires APPROVED + publisher; due articles publish", async () => {
    const future = new Date(Date.now() + 3600_000);
    expect(await schedulePublish({ articleId, at: future, actor: publisher })).toMatchObject({ ok: false, code: "NOT_APPROVED" });
    await transitionArticle({ articleId, to: "IN_REVIEW", actor: editor });
    const ref = await db.reference.create({ data: { kind: "BOOK", title: "IT-TEST source 2 (not real)" } });
    await db.articleReference.create({ data: { articleId, referenceId: ref.id } });
    await transitionArticle({ articleId, to: "APPROVED", actor: reviewer });
    expect(await schedulePublish({ articleId, at: future, actor: editor })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
    expect(await schedulePublish({ articleId, at: future, actor: publisher })).toMatchObject({ ok: true });
    expect(await publishDueArticles(new Date(Date.now() + 2 * 3600_000))).toBeGreaterThanOrEqual(1);
    expect((await db.article.findUniqueOrThrow({ where: { id: articleId } })).status).toBe("PUBLISHED");
    await db.reference.deleteMany({ where: { title: "IT-TEST source 2 (not real)" } });
  });
});

describe("public reads over the database", () => {
  it("returns Malayalam content intact (UTF-8)", async () => {
    const a = await getArticle("hijra-to-madinah");
    expect(a?.title.ml).toBe("മദീനയിലേക്കുള്ള ഹിജ്റ");
    expect(a?.glossarySlugs).toContain("hijra");
  });
  it("on-this-day: 17 Ramadan finds Badr (FR-60)", async () => {
    expect((await getOnThisDay(9, 17)).map((e) => e.slug)).toContain("badr");
    expect(await getOnThisDay(1, 1)).toEqual([]);
  });
  it("search: Malayalam, English and spelling variants of a name (FR-41/43)", async () => {
    expect((await search("ഖാലിദ്")).some((r) => r.slug === "khalid")).toBe(true);
    expect((await search("khalid")).some((r) => r.slug === "khalid")).toBe(true);
    expect((await search("Usman")).some((r) => r.slug === "uthman")).toBe(true);
    expect((await search("zzzzqqq"))).toEqual([]);
  });
  it("unpublished demo workflow articles never appear in search", async () => {
    expect((await search("DRAFT")).some((r) => r.kind === "article")).toBe(false);
  });
});

describe("feedback (FR-75/78)", () => {
  it("saves a valid report linked to the article", async () => {
    const r = await createFeedback({ kind: "ERROR_FACT", articleSlug: "hijra-to-madinah", comment: "IT-TEST date looks wrong here" }, { ip: "it-1" });
    expect(r).toEqual({ ok: true });
    const row = await db.feedback.findFirstOrThrow({ where: { comment: { startsWith: "IT-TEST date" } }, include: { article: true } });
    expect(row.article?.slug).toBe("hijra-to-madinah");
    expect(row.status).toBe("NEW");
  });
  it("rejects short comments, bad email; honeypot stores nothing; rate-limits", async () => {
    expect(await createFeedback({ kind: "GENERAL", comment: "short" }, { ip: "it-2" })).toMatchObject({ ok: false, code: "INVALID" });
    expect(await createFeedback({ kind: "GENERAL", comment: "IT-TEST long enough text", contactEmail: "nope" }, { ip: "it-2" })).toMatchObject({ ok: false, code: "INVALID" });
    expect(await createFeedback({ kind: "GENERAL", comment: "IT-TEST bot message here", website: "http://spam" }, { ip: "it-3" })).toEqual({ ok: true });
    expect(await db.feedback.count({ where: { comment: "IT-TEST bot message here" } })).toBe(0);
    for (let i = 0; i < 5; i++) await createFeedback({ kind: "GENERAL", comment: `IT-TEST rate ${i} message` }, { ip: "it-4" });
    expect(await createFeedback({ kind: "GENERAL", comment: "IT-TEST rate over limit" }, { ip: "it-4" })).toMatchObject({ ok: false, code: "RATE_LIMITED" });
  });
});
