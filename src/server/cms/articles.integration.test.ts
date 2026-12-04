// Integration tests against the real local PostgreSQL (npm run db:up + db:seed first).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import * as A from "./articles";
import type { Actor } from "./articles";

const RUN = `it-art-${Date.now().toString(36)}`;
let editor: Actor, translator: Actor, reviewer: Actor, publisher: Actor, superAdmin: Actor;
let eraId = "", otherEraId = "", topicId = "";
let id = "";
const ids: string[] = [];

const actor = async (email: string): Promise<Actor> => { const u = await db.user.findUniqueOrThrow({ where: { email } }); return { id: u.id, role: u.adminRole! }; };
const l = (ml: string, en = "") => ({ ml, en });
const body = [
  { id: "b1", type: "heading", level: 2, text: l("തലക്കെട്ട്", "") },
  { id: "b2", type: "paragraph", text: l("ഖണ്ഡിക", "") },
];
const lang = (title: string) => ({ title, summary: "", keyPoints: [] as string[] });
const v = async () => (await db.article.findUniqueOrThrow({ where: { id } })).version;

async function saveNow(a: Actor, extra: Record<string, unknown>, manual = true) {
  return A.saveArticle(a, { articleId: id, baseVersion: await v(), manual, ...extra });
}

beforeAll(async () => {
  [editor, translator, reviewer, publisher] = await Promise.all(["editor", "translator", "reviewer", "publisher"].map((n) => actor(`${n}@local.test`)));
  superAdmin = await actor(process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@local.test");
  const eras = await db.era.findMany({ take: 2, orderBy: { sortOrder: "asc" } });
  eraId = eras[0].id; otherEraId = eras[1].id;
  const t = await db.topic.findFirst({ where: { eraId } });
  topicId = t?.id ?? "";
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entityId: { in: ids } } });
  await db.article.deleteMany({ where: { id: { in: ids } } });
  await db.reference.deleteMany({ where: { title: { startsWith: RUN } } });
  await db.$disconnect();
});

describe("create + list", () => {
  it("denies creation to non-editors and validates input", async () => {
    for (const a of [translator, reviewer, publisher]) expect(await A.createArticle(a, { eraId, titleMl: "x" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await A.createArticle(editor, { eraId, titleMl: "  " })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await A.createArticle(editor, { eraId: "nope", titleMl: "x" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await A.createArticle(editor, { eraId: otherEraId, topicId: topicId || "zz", titleMl: "x" })).toMatchObject({ ok: false });
  });
  it("creates a DRAFT with an ml translation, version 1 and an audit row", async () => {
    const r = await A.createArticle(editor, { eraId, titleMl: `${RUN} ലേഖനം`, slug: RUN });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    id = r.id; ids.push(id);
    const a = await db.article.findUniqueOrThrow({ where: { id }, include: { translations: true, versions: true } });
    expect(a).toMatchObject({ status: "DRAFT", version: 1 });
    expect(a.translations.map((t) => t.lang)).toEqual(["ml"]);
    expect(a.versions).toHaveLength(1);
    expect(await db.auditLog.count({ where: { entityId: id, action: "article.create", actorId: editor.id } })).toBe(1);
    expect(await A.createArticle(editor, { eraId, titleMl: "dup", slug: RUN })).toMatchObject({ ok: false, code: "VALIDATION" });
  });
  it("lists with filters, counts and pagination", async () => {
    const r = await A.listArticles(editor, { q: RUN, status: "DRAFT" });
    expect(r.items.map((i) => i.id)).toContain(id);
    expect(r.counts.DRAFT).toBeGreaterThanOrEqual(1);
    expect(Object.keys(r.counts)).toHaveLength(7);
    expect((await A.listArticles(editor, { q: RUN, status: "PUBLISHED" })).items).toHaveLength(0);
    expect((await A.listArticles(editor, { q: RUN, en: "NOT_STARTED" })).items.map((i) => i.id)).toContain(id);
    expect((await A.listArticles(editor, { page: 9999 })).items).toHaveLength(0);
  });
});

describe("save", () => {
  it("rejects invalid bodies and over-long key points", async () => {
    expect(await saveNow(editor, { body: [{ id: "x", type: "nope" }] })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveNow(editor, { ml: { ...lang("t"), keyPoints: ["1", "2", "3", "4", "5", "6"] } })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveNow(editor, { ml: lang(""), })).toMatchObject({ ok: false, code: "VALIDATION" });
  });
  it("manual save versions; metadata + links sync; audit written", async () => {
    const [person, event, place, term] = await Promise.all([db.person.findFirstOrThrow(), db.event.findFirstOrThrow(), db.place.findFirstOrThrow(), db.glossaryTerm.findFirstOrThrow()]);
    const ref = await db.reference.create({ data: { title: `${RUN} source`, kind: "BOOK" } });
    const before = await v();
    const r = await saveNow(editor, {
      ml: { title: `${RUN} ലേഖനം`, summary: "സംഗ്രഹം", keyPoints: ["a", "b", "c"] }, en: lang("English title"), body,
      meta: { eraId, topicId: null, sortOrder: 7, readingMinutes: 4, coverId: null, audioId: null, videoUrl: "https://youtu.be/dQw4w9WgXcQ", dailyStory: true, featuredOn: null },
      links: { referenceIds: [ref.id], personIds: [person.id], eventIds: [event.id], placeIds: [place.id], glossaryIds: [term.id] },
    });
    expect(r).toMatchObject({ ok: true, version: before + 1, coalesced: false });
    const a = await db.article.findUniqueOrThrow({ where: { id }, include: { references: true, people: true, events: true, places: true, glossary: true, translations: true } });
    expect(a).toMatchObject({ sortOrder: 7, readingMinutes: 4, dailyStory: true, videoUrl: "https://youtu.be/dQw4w9WgXcQ" });
    expect([a.references.length, a.people.length, a.events.length, a.places.length, a.glossary.length]).toEqual([1, 1, 1, 1, 1]);
    expect(a.translations.find((t) => t.lang === "en")).toMatchObject({ title: "English title", status: "IN_PROGRESS" });
    expect(await db.articleVersion.count({ where: { articleId: id, version: before + 1 } })).toBe(1);
    expect(await db.auditLog.count({ where: { entityId: id, action: "article.update" } })).toBeGreaterThanOrEqual(1);
    // replacing links removes old rows
    await saveNow(editor, { links: { referenceIds: [], personIds: [], eventIds: [], placeIds: [], glossaryIds: [] } });
    expect(await db.articlePerson.count({ where: { articleId: id } })).toBe(0);
    await saveNow(editor, { links: { referenceIds: [ref.id], personIds: [], eventIds: [], placeIds: [], glossaryIds: [] } });
  });
  it("validates metadata (bad video host, unknown link ids, wrong media kind)", async () => {
    const m = { eraId, topicId: null, sortOrder: 0, readingMinutes: 3, coverId: null, audioId: null, videoUrl: null, dailyStory: false, featuredOn: null };
    expect(await saveNow(editor, { meta: { ...m, videoUrl: "https://youtube.com.evil.io/watch?v=abcdefghijk" } })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveNow(editor, { meta: { ...m, videoUrl: "javascript:alert(1)" } })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveNow(editor, { links: { referenceIds: ["missing"], personIds: [], eventIds: [], placeIds: [], glossaryIds: [] } })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveNow(editor, { meta: { ...m, coverId: "missing" } })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await saveNow(editor, { meta: { ...m, eraId: otherEraId, topicId: topicId || "zz" } })).toMatchObject({ ok: false });
  });
  it("autosaves coalesce into one version per minute; manual saves always version", async () => {
    await saveNow(editor, { ml: lang(`${RUN} ലേഖനം`) }, true);
    const start = await v();
    const a1 = await saveNow(editor, { ml: lang(`${RUN} ലേഖനം 1`) }, false);
    const a2 = await saveNow(editor, { ml: lang(`${RUN} ലേഖനം 2`) }, false);
    expect(a1).toMatchObject({ ok: true, coalesced: true, version: start });
    expect(a2).toMatchObject({ ok: true, coalesced: true, version: start });
    expect(await v()).toBe(start);
    const snap = (await db.articleVersion.findUniqueOrThrow({ where: { articleId_version: { articleId: id, version: start } } })).snapshot as { translations: { lang: string; title: string }[] };
    expect(snap.translations.find((t) => t.lang === "ml")?.title).toBe(`${RUN} ലേഖനം 2`);
    expect(await saveNow(editor, { ml: lang(`${RUN} ലേഖനം 3`) }, true)).toMatchObject({ ok: true, coalesced: false, version: start + 1 });
  });
  it("detects stale saves (conflict) unless forced", async () => {
    const stale = (await v()) - 1;
    expect(await A.saveArticle(editor, { articleId: id, baseVersion: stale, manual: true, ml: lang(`${RUN} ലേഖനം`) })).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(await A.saveArticle(editor, { articleId: id, baseVersion: stale, manual: true, force: true, ml: lang(`${RUN} ലേഖനം`) })).toMatchObject({ ok: true });
  });
  it("denies saving to roles without edit rights", async () => {
    for (const a of [reviewer, publisher]) expect(await saveNow(a, { en: lang("x") })).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });
});

describe("translator merge rule (FR-86)", () => {
  it("only the .en leaves of existing blocks change; structure changes are rejected", async () => {
    await saveNow(editor, { body });
    const sub = [
      { id: "b1", type: "heading", level: 3, text: l("TAMPER", "Heading") },
      { id: "b2", type: "paragraph", text: l("TAMPER", "Paragraph EN") },
    ];
    const r = await saveNow(translator, { body: sub, en: { title: "T title", summary: "S", keyPoints: ["k"] } });
    expect(r.ok).toBe(true);
    const ml = await db.articleTranslation.findUniqueOrThrow({ where: { articleId_lang: { articleId: id, lang: "ml" } } });
    expect(ml.body).toEqual([
      { id: "b1", type: "heading", level: 2, text: l("തലക്കെട്ട്", "Heading") },
      { id: "b2", type: "paragraph", text: l("ഖണ്ഡിക", "Paragraph EN") },
    ]);
    expect(await db.articleTranslation.findUniqueOrThrow({ where: { articleId_lang: { articleId: id, lang: "en" } } })).toMatchObject({ title: "T title", body: null });

    expect(await saveNow(translator, { body: [...sub, { id: "b3", type: "paragraph", text: l("", "new") }] })).toMatchObject({ ok: false, code: "TRANSLATOR_STRUCTURE" });
    expect(await saveNow(translator, { body: [sub[1], sub[0]] })).toMatchObject({ ok: false, code: "TRANSLATOR_STRUCTURE" });
    expect(await saveNow(translator, { body: sub.slice(0, 1) })).toMatchObject({ ok: false, code: "TRANSLATOR_STRUCTURE" });
  });
  it("translators cannot send ml text, metadata or links", async () => {
    expect(await saveNow(translator, { ml: lang("x") })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await saveNow(translator, { meta: { eraId, topicId: null, sortOrder: 0, readingMinutes: 1, coverId: null, audioId: null, videoUrl: null, dailyStory: false, featuredOn: null } })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await A.setTranslationStatus(translator, { articleId: id, status: "DONE" })).toMatchObject({ ok: true });
    expect(await A.setTranslationStatus(reviewer, { articleId: id, status: "DONE" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });
});

describe("workflow + publish gate", () => {
  it("runs draft → review → changes → review → approved → published with the gate enforced", async () => {
    expect(await A.transition(editor, { articleId: id, to: "IN_REVIEW" })).toMatchObject({ ok: true });
    expect(await saveNow(editor, { en: lang("x") })).toMatchObject({ ok: false, code: "NOT_EDITABLE" });
    expect(await A.transition(publisher, { articleId: id, to: "PUBLISHED" })).toMatchObject({ ok: false, code: "NOT_APPROVED", error: "Content must be approved by a reviewer first." });
    expect(await A.schedule(publisher, { articleId: id, at: new Date(Date.now() + 3600_000).toISOString() })).toMatchObject({ ok: false, error: "Content must be approved by a reviewer first." });
    expect(await A.transition(reviewer, { articleId: id, to: "CHANGES_REQUESTED" })).toMatchObject({ ok: false, code: "COMMENT_REQUIRED" });
    expect(await A.transition(reviewer, { articleId: id, to: "CHANGES_REQUESTED", comment: "Fix it" })).toMatchObject({ ok: true });
    expect(await A.transition(editor, { articleId: id, to: "IN_REVIEW" })).toMatchObject({ ok: true });
    expect(await A.transition(superAdmin, { articleId: id, to: "APPROVED" })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
    expect(await A.transition(reviewer, { articleId: id, to: "APPROVED" })).toMatchObject({ ok: true }); // a source was linked above
    expect(await A.transition(editor, { articleId: id, to: "PUBLISHED" })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
    expect(await A.schedule(publisher, { articleId: id, at: new Date(Date.now() - 1000).toISOString() })).toMatchObject({ ok: false });
    expect(await A.schedule(publisher, { articleId: id, at: new Date(Date.now() + 3600_000).toISOString() })).toMatchObject({ ok: true });
    expect(await A.transition(publisher, { articleId: id, to: "PUBLISHED" })).toMatchObject({ ok: true });
    const data = await A.getArticleForEdit(editor, id);
    expect(data?.reviewedBy?.name).toBeTruthy(); // derived from the APPROVED review row
    expect(await A.transition(editor, { articleId: id, to: "DRAFT" })).toMatchObject({ ok: true });
  });
  it("MISSING_SOURCES blocks approval", async () => {
    const r = await A.createArticle(editor, { eraId, titleMl: `${RUN} no sources` });
    if (!r.ok) throw new Error("create failed");
    ids.push(r.id);
    await db.articleTranslation.update({ where: { articleId_lang: { articleId: r.id, lang: "ml" } }, data: { body: body as never } });
    expect(await A.transition(editor, { articleId: r.id, to: "IN_REVIEW" })).toMatchObject({ ok: true });
    expect(await A.transition(reviewer, { articleId: r.id, to: "APPROVED" })).toMatchObject({ ok: false, code: "MISSING_SOURCES" });
  });
});

describe("comments (FR-91)", () => {
  it("reviewers and editors comment on a block; others are denied; resolve works", async () => {
    const c = await A.addComment(reviewer, { articleId: id, anchor: "b2", body: "Cite the page" });
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(await A.addComment(translator, { articleId: id, body: "x" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await A.addComment(editor, { articleId: id, anchor: "ghost", body: "x" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await A.addComment(editor, { articleId: id, body: "  " })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await A.resolveComment(publisher, { commentId: c.commentId, resolved: true })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await A.resolveComment(editor, { commentId: c.commentId, resolved: true })).toMatchObject({ ok: true });
    const data = await A.getArticleForEdit(editor, id);
    expect(data?.reviews.find((r) => r.id === c.commentId)).toMatchObject({ anchor: "b2", resolved: true, verdict: "COMMENT" });
  });
});

describe("versions + restore", () => {
  it("lists versions, summarises diffs and restores as a new version", async () => {
    const first = await saveNow(editor, { body: [body[0]] });
    expect(first.ok).toBe(true);
    const data = await A.getArticleForEdit(editor, id);
    expect(data!.versions.length).toBeGreaterThan(2);
    const cur = data!.article.version;
    const d = await A.versionDiff(editor, { articleId: id, version: cur });
    expect(d).toMatchObject({ ok: true, diff: { vsPrevious: { removed: 1 } } });
    const target = data!.versions.find((x) => x.version < cur)!.version;
    expect(await A.restore(reviewer, { articleId: id, version: target })).toMatchObject({ ok: false, code: "FORBIDDEN_ROLE" });
    const r = await A.restore(editor, { articleId: id, version: target });
    expect(r).toMatchObject({ ok: true, version: cur + 1 });
    expect(await A.restore(editor, { articleId: id, version: 99999 })).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});

describe("lookup + delete", () => {
  it("search returns slug + name for entities and handles empty media library queries", async () => {
    const r = await A.lookup(editor, { kind: "person", q: "" });
    expect(r.ok && r.items.length > 0 && !!r.items[0].slug).toBe(true);
    expect(await A.lookup(editor, { kind: "image", q: "zzz-no-such" })).toMatchObject({ ok: true, items: [] });
    expect(await A.lookup(editor, { kind: "bogus", q: "" })).toMatchObject({ ok: false });
  });
  it("only SUPER_ADMIN deletes, and only drafts", async () => {
    expect(await A.deleteArticle(editor, { articleId: id })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    await db.article.update({ where: { id }, data: { status: "ARCHIVED" } });
    expect(await A.deleteArticle(superAdmin, { articleId: id })).toMatchObject({ ok: false, code: "NOT_DRAFT" });
    await db.article.update({ where: { id }, data: { status: "DRAFT" } });
    expect(await A.deleteArticle(superAdmin, { articleId: id })).toMatchObject({ ok: true });
    expect(await db.article.count({ where: { id } })).toBe(0);
    expect(await db.auditLog.count({ where: { entityId: id, action: "article.delete" } })).toBe(1);
  });
});


describe("atomic save conflict check", () => {
  it("two concurrent saves with the same baseVersion: exactly one wins, the other gets CONFLICT", async () => {
    const r = await A.createArticle(editor, { eraId, titleMl: `${RUN} race`, slug: `${RUN}-race` });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rid = (r as unknown as { id: string }).id;
    ids.push(rid);
    const base = (await db.article.findUniqueOrThrow({ where: { id: rid } })).version;
    const save = (t: string) => A.saveArticle(editor, { articleId: rid, baseVersion: base, manual: true, ml: lang(`${RUN} ${t}`) });
    const rs = await Promise.all([save("a"), save("b"), save("c")]);
    expect(rs.filter((x) => x.ok)).toHaveLength(1);
    expect(rs.filter((x) => !x.ok && x.code === "CONFLICT")).toHaveLength(2);
    expect((await db.article.findUniqueOrThrow({ where: { id: rid } })).version).toBe(base + 1);
  });
});
