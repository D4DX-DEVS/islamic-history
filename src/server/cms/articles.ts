import "server-only";
import { z } from "zod";
import type { AdminRole, ArticleStatus, Prisma, TranslationStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { publicPicture } from "@/lib/media-url";
import { diffBodies, isSafeUrl, mergeTranslatorBody, parseBody, youtubeId, type BodyDiff } from "@/lib/blocks";
import { restoreVersion, schedulePublish, transitionArticle } from "../article-workflow";

// Admin CMS article logic (Step 7). No Next imports: server actions in src/server/actions/cms-articles.ts are thin wrappers.
export type Actor = { id: string; role: AdminRole };
export type Fail = { ok: false; code: string; error: string };
export type Ok<T = object> = { ok: true } & T;
export type Result<T = object> = Ok<T> | Fail;
const fail = (code: string, error: string): Fail => ({ ok: false, code, error });

export const EDITABLE: ArticleStatus[] = ["DRAFT", "IN_TRANSLATION", "CHANGES_REQUESTED"];
export const STATUSES: ArticleStatus[] = ["DRAFT", "IN_TRANSLATION", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED", "PUBLISHED", "ARCHIVED"];
export const PAGE_SIZE = 20;
const COALESCE_MS = 60_000;
const id = z.string().min(1).max(60);
const zFail = (e: z.ZodError): Fail => fail("VALIDATION", e.issues[0]?.message ?? "Invalid input");

async function audit(tx: Prisma.TransactionClient | typeof db, actor: Actor, action: string, entityId: string, detail?: Prisma.InputJsonValue) {
  await tx.auditLog.create({ data: { actorId: actor.id, action, entity: "Article", entityId, detail } });
}

// ───────────── list ─────────────
export type ArticleQuery = { status?: string; era?: string; topic?: string; en?: string; q?: string; page?: number };
export type ArticleRow = {
  id: string; slug: string; titleMl: string; titleEn: string; eraName: string; status: ArticleStatus; enStatus: TranslationStatus;
  version: number; updatedAt: string; isDemo: boolean;
};

export async function listArticles(_actor: Actor, q: ArticleQuery) {
  const base: Prisma.ArticleWhereInput = {};
  if (q.era) base.era = { slug: q.era };
  if (q.topic) base.topic = { slug: q.topic };
  if (q.en === "NOT_STARTED") base.OR = [{ translations: { none: { lang: "en" } } }, { translations: { some: { lang: "en", status: "NOT_STARTED" } } }];
  else if (q.en === "IN_PROGRESS" || q.en === "DONE") base.translations = { some: { lang: "en", status: q.en } };
  const term = q.q?.trim();
  if (term) base.AND = [{ translations: { some: { title: { contains: term, mode: "insensitive" } } } }];
  const status = STATUSES.includes(q.status as ArticleStatus) ? (q.status as ArticleStatus) : undefined;
  const where: Prisma.ArticleWhereInput = status ? { ...base, status } : base;
  const page = Math.max(1, Math.floor(q.page ?? 1));
  const [rows, total, grouped] = await Promise.all([
    db.article.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, include: { era: { select: { nameEn: true } }, translations: { select: { lang: true, title: true, status: true } } } }),
    db.article.count({ where }),
    db.article.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, grouped.find((g) => g.status === s)?._count._all ?? 0])) as Record<ArticleStatus, number>;
  const items: ArticleRow[] = rows.map((a) => {
    const ml = a.translations.find((t) => t.lang === "ml"), en = a.translations.find((t) => t.lang === "en");
    return { id: a.id, slug: a.slug, titleMl: ml?.title ?? "", titleEn: en?.title ?? "", eraName: a.era.nameEn, status: a.status, enStatus: en?.status ?? "NOT_STARTED", version: a.version, updatedAt: a.updatedAt.toISOString(), isDemo: a.isDemo };
  });
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), counts, all: Object.values(counts).reduce((x, y) => x + y, 0) };
}

// ───────────── create ─────────────
const CreateSchema = z.object({
  eraId: id, topicId: id.nullish(), titleMl: z.string().trim().min(1, "Enter the Malayalam title").max(300),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes").max(100).optional(),
});

export async function createArticle(actor: Actor, input: unknown): Promise<Result<{ id: string }>> {
  if (!can(actor.role, "article.edit.ml")) return fail("FORBIDDEN", "Your role cannot create articles.");
  const p = CreateSchema.safeParse(input);
  if (!p.success) return zFail(p.error);
  const d = p.data;
  const era = await db.era.findUnique({ where: { id: d.eraId }, select: { id: true, slug: true } });
  if (!era) return fail("VALIDATION", "Choose a valid era.");
  if (d.topicId) {
    const t = await db.topic.findUnique({ where: { id: d.topicId }, select: { eraId: true } });
    if (!t || t.eraId !== era.id) return fail("VALIDATION", "That topic belongs to a different era.");
  }
  const slug = d.slug ?? `${era.slug}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  if (await db.article.findUnique({ where: { slug }, select: { id: true } })) return fail("VALIDATION", "That slug is already used.");
  const last = await db.article.aggregate({ where: { eraId: era.id }, _max: { sortOrder: true } });
  const created = await db.$transaction(async (tx) => {
    const a = await tx.article.create({
      data: { slug, eraId: era.id, topicId: d.topicId ?? null, sortOrder: (last._max.sortOrder ?? 0) + 1, createdById: actor.id, translations: { create: [{ lang: "ml", title: d.titleMl, keyPoints: [], body: [], status: "IN_PROGRESS" }] } },
      include: { translations: true },
    });
    const u = await tx.user.findUnique({ where: { id: actor.id }, select: { name: true } });
    await tx.articleVersion.create({ data: { articleId: a.id, version: 1, authorId: actor.id, authorName: u?.name, snapshot: { status: a.status, translations: a.translations } as unknown as Prisma.InputJsonValue } });
    await audit(tx, actor, "article.create", a.id, { slug, eraId: era.id });
    return a;
  });
  return { ok: true, id: created.id };
}

// ───────────── load for editor ─────────────
export async function getArticleForEdit(actor: Actor, articleId: string) {
  const a = await db.article.findUnique({
    where: { id: articleId },
    include: {
      translations: true, cover: { select: { id: true, url: true } }, audio: { select: { id: true, url: true } },
      references: { include: { reference: true }, orderBy: { order: "asc" } },
      people: { include: { person: { select: { id: true, slug: true, nameEn: true, nameMl: true } } } },
      events: { include: { event: { select: { id: true, slug: true, nameEn: true, nameMl: true } } } },
      places: { include: { place: { select: { id: true, slug: true, nameEn: true, nameMl: true } } } },
      glossary: { include: { term: { select: { id: true, slug: true, termEn: true, termMl: true } } } },
      reviews: { orderBy: { createdAt: "desc" }, take: 200, include: { reviewer: { select: { name: true } } } },
      versions: { orderBy: { version: "desc" }, take: 50, select: { version: true, authorName: true, createdAt: true } },
    },
  });
  if (!a) return null;
  const tl = (l: "ml" | "en") => a.translations.find((t) => t.lang === l);
  const ml = tl("ml"), en = tl("en");
  const approval = a.reviews.find((r) => r.verdict === "APPROVED"); // newest first → latest approval (derived, never editable)
  const lang = (t: typeof ml) => ({ title: t?.title ?? "", summary: t?.summary ?? "", keyPoints: t?.keyPoints ?? [], status: (t?.status ?? "NOT_STARTED") as TranslationStatus });
  return {
    viewerRole: actor.role,
    article: {
      id: a.id, slug: a.slug, status: a.status, version: a.version, eraId: a.eraId, topicId: a.topicId, sortOrder: a.sortOrder, readingMinutes: a.readingMinutes,
      cover: a.cover, audio: a.audio, videoUrl: a.videoUrl, dailyStory: a.dailyStory, featuredOn: a.featuredOn?.toISOString() ?? null,
      scheduledAt: a.scheduledAt?.toISOString() ?? null, publishedAt: a.publishedAt?.toISOString() ?? null, isDemo: a.isDemo,
    },
    ml: lang(ml), en: lang(en), body: (Array.isArray(ml?.body) ? ml.body : []) as unknown as import("@/lib/content/types").Block[],
    references: a.references.map((r) => ({ id: r.referenceId, title: r.reference.title, kind: r.reference.kind, author: r.reference.author, disputed: r.reference.disputed })),
    people: a.people.map((x) => ({ id: x.person.id, slug: x.person.slug, label: x.person.nameEn || x.person.nameMl })),
    events: a.events.map((x) => ({ id: x.event.id, slug: x.event.slug, label: x.event.nameEn || x.event.nameMl })),
    places: a.places.map((x) => ({ id: x.place.id, slug: x.place.slug, label: x.place.nameEn || x.place.nameMl })),
    glossary: a.glossary.map((x) => ({ id: x.term.id, slug: x.term.slug, label: x.term.termEn || x.term.termMl })),
    reviews: a.reviews.map((r) => ({ id: r.id, anchor: r.anchor, body: r.body, verdict: r.verdict, resolved: r.resolved, version: r.version, createdAt: r.createdAt.toISOString(), reviewer: r.reviewer.name ?? "Reviewer" })),
    reviewedBy: approval ? { name: approval.reviewer.name ?? "Reviewer", date: approval.createdAt.toISOString() } : null,
    versions: a.versions.map((v) => ({ version: v.version, author: v.authorName ?? "—", at: v.createdAt.toISOString() })),
  };
}
export type EditorData = NonNullable<Awaited<ReturnType<typeof getArticleForEdit>>>;

// ───────────── save (editor + translator) ─────────────
const langDoc = z.object({ title: z.string().max(300), summary: z.string().max(2000), keyPoints: z.array(z.string().trim().max(500)).max(5, "At most 5 key points per language") });
const urlOrNull = z.string().max(2000).nullable().refine((u) => u === null || u === "" || isSafeUrl(u), "Invalid URL");
const SaveSchema = z.object({
  articleId: id, baseVersion: z.number().int().min(1), manual: z.boolean(), force: z.boolean().optional(),
  ml: langDoc.extend({ title: z.string().trim().min(1, "The Malayalam title is required").max(300) }).optional(),
  en: langDoc.optional(),
  body: z.unknown().optional(),
  meta: z.object({
    eraId: id, topicId: id.nullable(), sortOrder: z.number().int().min(0).max(100000), readingMinutes: z.number().int().min(1).max(240),
    coverId: id.nullable(), audioId: id.nullable(), videoUrl: urlOrNull, dailyStory: z.boolean(), featuredOn: z.string().datetime().nullable(),
  }).optional(),
  links: z.object({
    referenceIds: z.array(id).max(100), personIds: z.array(id).max(100), eventIds: z.array(id).max(100), placeIds: z.array(id).max(100), glossaryIds: z.array(id).max(100),
  }).optional(),
});
export type SaveInput = z.input<typeof SaveSchema>;

const uniq = (l: string[]) => [...new Set(l)];

export async function saveArticle(actor: Actor, input: unknown): Promise<Result<{ version: number; coalesced: boolean; savedAt: string }>> {
  const p = SaveSchema.safeParse(input);
  if (!p.success) return zFail(p.error);
  const d = p.data;
  const canMl = can(actor.role, "article.edit.ml"), canEn = can(actor.role, "article.edit.en");
  if (!canMl && !canEn) return fail("FORBIDDEN", "Your role cannot edit articles.");
  if (!canMl && (d.ml || d.meta || d.links)) return fail("FORBIDDEN", "Translators can only edit English text.");

  return db.$transaction(async (tx): Promise<Result<{ version: number; coalesced: boolean; savedAt: string }>> => {
    const a0 = await tx.article.findUnique({ where: { id: d.articleId }, select: { status: true } });
    if (!a0) return fail("NOT_FOUND", "Article not found.");
    if (!EDITABLE.includes(a0.status)) return fail("NOT_EDITABLE", "Move the article back to Draft before editing.");
    // Atomic compare-and-set: this write takes the row lock and only matches while the version is still the one the editor loaded,
    // so of two concurrent saves with the same baseVersion exactly one proceeds (the other waits, re-checks, and gets CONFLICT).
    const claim = await tx.article.updateMany({ where: { id: d.articleId, status: { in: EDITABLE }, ...(d.force ? {} : { version: d.baseVersion }) }, data: { updatedAt: new Date() } });
    if (claim.count !== 1) return fail("CONFLICT", "Someone else saved a newer version of this article. Reload to see it, or overwrite with your changes.");
    const a = await tx.article.findUniqueOrThrow({ where: { id: d.articleId }, include: { translations: true } }); // fresh read under the lock
    const mlRow = a.translations.find((t) => t.lang === "ml"), enRow = a.translations.find((t) => t.lang === "en");

    // Body: editors replace it; translators may only merge `.en` leaves into the stored body (FR-86).
    let body: Prisma.InputJsonValue | undefined;
    if (d.body !== undefined) {
      const r = canMl ? parseBody(d.body) : mergeTranslatorBody(mlRow?.body ?? [], d.body);
      if (!r.ok) return fail(canMl ? "VALIDATION" : "TRANSLATOR_STRUCTURE", r.error);
      body = r.body as unknown as Prisma.InputJsonValue;
    }

    // Metadata + links (editors only).
    let metaData: Prisma.ArticleUncheckedUpdateInput = {};
    if (d.meta) {
      const m = d.meta;
      const [era, topic, cover, audio] = await Promise.all([
        tx.era.findUnique({ where: { id: m.eraId }, select: { id: true } }),
        m.topicId ? tx.topic.findUnique({ where: { id: m.topicId }, select: { eraId: true } }) : null,
        m.coverId ? tx.media.findUnique({ where: { id: m.coverId }, select: { kind: true } }) : null,
        m.audioId ? tx.media.findUnique({ where: { id: m.audioId }, select: { kind: true } }) : null,
      ]);
      if (!era) return fail("VALIDATION", "Choose a valid era.");
      if (m.topicId && (!topic || topic.eraId !== m.eraId)) return fail("VALIDATION", "That topic belongs to a different era.");
      if (m.coverId && cover?.kind !== "IMAGE") return fail("VALIDATION", "The cover must be an image from the media library.");
      if (m.audioId && audio?.kind !== "AUDIO") return fail("VALIDATION", "Narration must be an audio file from the media library.");
      if (m.videoUrl && /youtu/i.test(m.videoUrl) && !youtubeId(m.videoUrl)) return fail("VALIDATION", "Use a youtube.com, youtu.be or youtube-nocookie.com link.");
      metaData = { eraId: m.eraId, topicId: m.topicId, sortOrder: m.sortOrder, readingMinutes: m.readingMinutes, coverId: m.coverId, audioId: m.audioId, videoUrl: m.videoUrl || null, dailyStory: m.dailyStory, featuredOn: m.featuredOn ? new Date(m.featuredOn) : null };
    }
    if (d.links) {
      const l = d.links;
      const [r, pe, ev, pl, gl] = await Promise.all([
        tx.reference.count({ where: { id: { in: l.referenceIds } } }), tx.person.count({ where: { id: { in: l.personIds } } }),
        tx.event.count({ where: { id: { in: l.eventIds } } }), tx.place.count({ where: { id: { in: l.placeIds } } }), tx.glossaryTerm.count({ where: { id: { in: l.glossaryIds } } }),
      ]);
      if (r !== uniq(l.referenceIds).length || pe !== uniq(l.personIds).length || ev !== uniq(l.eventIds).length || pl !== uniq(l.placeIds).length || gl !== uniq(l.glossaryIds).length)
        return fail("VALIDATION", "One of the linked items no longer exists. Reload the page.");
    }

    // Translations.
    const touchedMl = !!d.ml || body !== undefined; // translators reach here only with a merged body (English leaves)
    if (touchedMl) {
      const data = { ...(d.ml ? { title: d.ml.title, summary: d.ml.summary, keyPoints: d.ml.keyPoints } : {}), ...(body !== undefined ? { body } : {}) };
      await tx.articleTranslation.upsert({ where: { articleId_lang: { articleId: a.id, lang: "ml" } }, create: { articleId: a.id, lang: "ml", title: d.ml?.title ?? "", keyPoints: [], status: "IN_PROGRESS", ...data }, update: data });
    }
    if (d.en) {
      const started = d.en.title.trim() || d.en.summary.trim() || d.en.keyPoints.length > 0 || body !== undefined;
      const data = { title: d.en.title, summary: d.en.summary, keyPoints: d.en.keyPoints };
      await tx.articleTranslation.upsert({
        where: { articleId_lang: { articleId: a.id, lang: "en" } },
        create: { articleId: a.id, lang: "en", ...data, status: started ? "IN_PROGRESS" : "NOT_STARTED", translatedById: actor.id },
        update: { ...data, ...(enRow && enRow.status === "NOT_STARTED" && started ? { status: "IN_PROGRESS" as const } : {}), ...(!canMl ? { translatedById: actor.id } : {}) },
      });
    }
    if (d.links) {
      const l = d.links;
      await Promise.all([
        tx.articleReference.deleteMany({ where: { articleId: a.id } }), tx.articlePerson.deleteMany({ where: { articleId: a.id } }), tx.articleEvent.deleteMany({ where: { articleId: a.id } }),
        tx.articlePlace.deleteMany({ where: { articleId: a.id } }), tx.articleGlossary.deleteMany({ where: { articleId: a.id } }),
      ]);
      await Promise.all([
        tx.articleReference.createMany({ data: uniq(l.referenceIds).map((referenceId, order) => ({ articleId: a.id, referenceId, order })) }),
        tx.articlePerson.createMany({ data: uniq(l.personIds).map((personId) => ({ articleId: a.id, personId })) }),
        tx.articleEvent.createMany({ data: uniq(l.eventIds).map((eventId) => ({ articleId: a.id, eventId })) }),
        tx.articlePlace.createMany({ data: uniq(l.placeIds).map((placeId) => ({ articleId: a.id, placeId })) }),
        tx.articleGlossary.createMany({ data: uniq(l.glossaryIds).map((termId) => ({ articleId: a.id, termId })) }),
      ]);
    }

    // Versioning (FR-87): manual saves always create a version; autosaves coalesce into the actor's latest version for 60 s.
    const fresh = await tx.article.findUniqueOrThrow({ where: { id: a.id }, include: { translations: true } });
    const snapshot = { status: fresh.status, translations: fresh.translations } as unknown as Prisma.InputJsonValue;
    const latest = await tx.articleVersion.findUnique({ where: { articleId_version: { articleId: a.id, version: a.version } } });
    const coalesce = !d.manual && !!latest && latest.authorId === actor.id && Date.now() - latest.createdAt.getTime() < COALESCE_MS && a.version > 1;
    let version = a.version;
    if (coalesce && latest) {
      await tx.articleVersion.update({ where: { id: latest.id }, data: { snapshot } });
      await tx.article.update({ where: { id: a.id }, data: { ...metaData, updatedAt: new Date() } });
    } else {
      version = a.version + 1;
      const u = await tx.user.findUnique({ where: { id: actor.id }, select: { name: true } });
      await tx.article.update({ where: { id: a.id }, data: { ...metaData, version } });
      await tx.articleVersion.create({ data: { articleId: a.id, version, authorId: actor.id, authorName: u?.name, snapshot } });
    }
    await audit(tx, actor, "article.update", a.id, { version, coalesced: coalesce, manual: d.manual, langs: [...(touchedMl ? ["ml"] : []), ...(d.en ? ["en"] : [])], meta: !!d.meta, links: !!d.links });
    return { ok: true, version, coalesced: coalesce, savedAt: new Date().toISOString() };
  });
}

export async function setTranslationStatus(actor: Actor, input: unknown): Promise<Result<{ status: TranslationStatus }>> {
  const p = z.object({ articleId: id, status: z.enum(["NOT_STARTED", "IN_PROGRESS", "DONE"]) }).safeParse(input);
  if (!p.success) return zFail(p.error);
  if (!can(actor.role, "article.edit.en")) return fail("FORBIDDEN", "Your role cannot change the English translation status.");
  const a = await db.article.findUnique({ where: { id: p.data.articleId }, select: { id: true } });
  if (!a) return fail("NOT_FOUND", "Article not found.");
  await db.articleTranslation.upsert({
    where: { articleId_lang: { articleId: a.id, lang: "en" } }, create: { articleId: a.id, lang: "en", title: "", keyPoints: [], status: p.data.status, translatedById: actor.id }, update: { status: p.data.status, translatedById: actor.id },
  });
  await audit(db, actor, "article.translation_status", a.id, { lang: "en", status: p.data.status });
  return { ok: true, status: p.data.status };
}

// ───────────── workflow wrappers ─────────────
const STATUS = z.enum(["DRAFT", "IN_TRANSLATION", "IN_REVIEW", "CHANGES_REQUESTED", "APPROVED", "PUBLISHED", "ARCHIVED"]);
export async function transition(actor: Actor, input: unknown): Promise<Result<{ status: ArticleStatus }>> {
  const p = z.object({ articleId: id, to: STATUS, comment: z.string().trim().max(2000).optional(), anchor: id.optional() }).safeParse(input);
  if (!p.success) return zFail(p.error);
  return transitionArticle({ ...p.data, actor });
}

export async function schedule(actor: Actor, input: unknown): Promise<Result> {
  const p = z.object({ articleId: id, at: z.string().datetime({ offset: true }) }).safeParse(input);
  if (!p.success) return zFail(p.error);
  return schedulePublish({ articleId: p.data.articleId, at: new Date(p.data.at), actor });
}

export async function restore(actor: Actor, input: unknown): Promise<Result<{ version: number }>> {
  const p = z.object({ articleId: id, version: z.number().int().min(1) }).safeParse(input);
  if (!p.success) return zFail(p.error);
  return restoreVersion({ ...p.data, actor });
}

// ───────────── comments (FR-91) ─────────────
const canComment = (role: AdminRole) => can(role, "article.review") || can(role, "article.edit.ml");

export async function addComment(actor: Actor, input: unknown): Promise<Result<{ commentId: string }>> {
  const p = z.object({ articleId: id, anchor: id.nullish(), body: z.string().trim().min(1, "Write a comment").max(2000) }).safeParse(input);
  if (!p.success) return zFail(p.error);
  if (!canComment(actor.role)) return fail("FORBIDDEN", "Your role cannot comment on articles.");
  const a = await db.article.findUnique({ where: { id: p.data.articleId }, include: { translations: { where: { lang: "ml" }, select: { body: true } } } });
  if (!a) return fail("NOT_FOUND", "Article not found.");
  if (p.data.anchor) {
    const body = a.translations[0]?.body;
    if (!Array.isArray(body) || !(body as { id?: string }[]).some((b) => b.id === p.data.anchor)) return fail("VALIDATION", "That block no longer exists.");
  }
  const c = await db.articleReview.create({ data: { articleId: a.id, reviewerId: actor.id, version: a.version, anchor: p.data.anchor ?? null, body: p.data.body, verdict: "COMMENT" } });
  await audit(db, actor, "article.comment", a.id, { commentId: c.id, anchor: p.data.anchor ?? null });
  return { ok: true, commentId: c.id };
}

export async function resolveComment(actor: Actor, input: unknown): Promise<Result> {
  const p = z.object({ commentId: id, resolved: z.boolean() }).safeParse(input);
  if (!p.success) return zFail(p.error);
  if (!canComment(actor.role)) return fail("FORBIDDEN", "Your role cannot resolve comments.");
  const c = await db.articleReview.findUnique({ where: { id: p.data.commentId } });
  if (!c || c.verdict === "APPROVED") return fail("NOT_FOUND", "Comment not found.");
  await db.articleReview.update({ where: { id: c.id }, data: { resolved: p.data.resolved } });
  await audit(db, actor, p.data.resolved ? "article.comment_resolve" : "article.comment_reopen", c.articleId, { commentId: c.id });
  return { ok: true };
}

// ───────────── version diff ─────────────
export type VersionDiff = { version: number; previous: number | null; vsPrevious: BodyDiff; vsCurrent: BodyDiff; titleChanged: boolean };
type Snap = { translations?: { lang: string; title: string; body: unknown }[] };
const mlOf = (s: unknown) => (s as Snap)?.translations?.find((t) => t.lang === "ml");

export async function versionDiff(_actor: Actor, input: unknown): Promise<Result<{ diff: VersionDiff }>> {
  const p = z.object({ articleId: id, version: z.number().int().min(1) }).safeParse(input);
  if (!p.success) return zFail(p.error);
  const [v, prev, cur] = await Promise.all([
    db.articleVersion.findUnique({ where: { articleId_version: { articleId: p.data.articleId, version: p.data.version } } }),
    db.articleVersion.findFirst({ where: { articleId: p.data.articleId, version: { lt: p.data.version } }, orderBy: { version: "desc" } }),
    db.articleTranslation.findUnique({ where: { articleId_lang: { articleId: p.data.articleId, lang: "ml" } } }),
  ]);
  if (!v) return fail("NOT_FOUND", "Version not found.");
  const body = mlOf(v.snapshot)?.body;
  return {
    ok: true,
    diff: {
      version: v.version, previous: prev?.version ?? null,
      vsPrevious: diffBodies(prev ? mlOf(prev.snapshot)?.body : [], body), vsCurrent: diffBodies(body, cur?.body),
      titleChanged: !!prev && mlOf(prev.snapshot)?.title !== mlOf(v.snapshot)?.title,
    },
  };
}

// ───────────── delete (SUPER_ADMIN, drafts only) ─────────────
export async function deleteArticle(actor: Actor, input: unknown): Promise<Result> {
  const p = z.object({ articleId: id }).safeParse(input);
  if (!p.success) return zFail(p.error);
  if (!can(actor.role, "article.delete")) return fail("FORBIDDEN", "Only a Super Admin can delete articles. Archive it instead.");
  const a = await db.article.findUnique({ where: { id: p.data.articleId }, select: { id: true, slug: true, status: true } });
  if (!a) return fail("NOT_FOUND", "Article not found.");
  if (a.status !== "DRAFT") return fail("NOT_DRAFT", "Only drafts can be deleted. Archive other articles through the workflow.");
  await db.$transaction(async (tx) => {
    await tx.article.delete({ where: { id: a.id } });
    await audit(tx, actor, "article.delete", a.id, { slug: a.slug });
  });
  return { ok: true };
}

// ───────────── lookups for pickers (FR-84) ─────────────
export type LookupKind = "person" | "event" | "place" | "glossary" | "reference" | "map" | "era" | "image" | "audio" | "video";
export type LookupItem = { id: string; slug?: string; label: string; sub?: string; url?: string; credit?: string; captionMl?: string; captionEn?: string; kind?: string; disputed?: boolean };

export async function lookup(_actor: Actor, input: unknown): Promise<Result<{ items: LookupItem[] }>> {
  const p = z.object({ kind: z.enum(["person", "event", "place", "glossary", "reference", "map", "era", "image", "audio", "video"]), q: z.string().trim().max(100).default("") }).safeParse(input);
  if (!p.success) return zFail(p.error);
  const { kind, q } = p.data;
  const c = (f: string) => ({ [f]: { contains: q, mode: "insensitive" as const } });
  const take = 12;
  let items: LookupItem[];
  switch (kind) {
    case "person": items = (await db.person.findMany({ where: q ? { OR: [c("nameEn"), c("nameMl"), c("slug"), { alternateNames: { has: q } }] } : {}, take, orderBy: { nameEn: "asc" } })).map((x) => ({ id: x.id, slug: x.slug, label: x.nameEn, sub: x.nameMl })); break;
    case "event": items = (await db.event.findMany({ where: q ? { OR: [c("nameEn"), c("nameMl"), c("slug")] } : {}, take, orderBy: { nameEn: "asc" } })).map((x) => ({ id: x.id, slug: x.slug, label: x.nameEn, sub: x.nameMl })); break;
    case "place": items = (await db.place.findMany({ where: q ? { OR: [c("nameEn"), c("nameMl"), c("slug")] } : {}, take, orderBy: { nameEn: "asc" } })).map((x) => ({ id: x.id, slug: x.slug, label: x.nameEn, sub: x.nameMl })); break;
    case "glossary": items = (await db.glossaryTerm.findMany({ where: q ? { OR: [c("termEn"), c("termMl"), c("slug")] } : {}, take, orderBy: { termEn: "asc" } })).map((x) => ({ id: x.id, slug: x.slug, label: x.termEn, sub: x.termMl })); break;
    case "map": items = (await db.historicalMap.findMany({ where: q ? { OR: [c("nameEn"), c("nameMl"), c("slug")] } : {}, take, orderBy: { nameEn: "asc" } })).map((x) => ({ id: x.id, slug: x.slug, label: x.nameEn, sub: x.nameMl })); break;
    case "era": items = (await db.era.findMany({ where: q ? { OR: [c("nameEn"), c("nameMl"), c("slug")] } : {}, take, orderBy: { sortOrder: "asc" } })).map((x) => ({ id: x.id, slug: x.slug, label: x.nameEn, sub: x.nameMl })); break;
    case "reference": items = (await db.reference.findMany({ where: q ? { OR: [c("title"), c("author")] } : {}, take, orderBy: { title: "asc" } })).map((x) => ({ id: x.id, label: x.title, sub: x.author ?? undefined, kind: x.kind, disputed: x.disputed })); break;
    default: items = (await db.media.findMany({ where: { kind: kind.toUpperCase() as "IMAGE" | "AUDIO" | "VIDEO", ...(q ? { OR: [c("captionEn"), c("captionMl"), c("url"), c("credit")] } : {}) }, take, orderBy: { createdAt: "desc" } }))
      .map((x) => ({ id: x.id, label: x.captionEn || x.captionMl || x.url.split("/").pop() || x.url, url: x.url, credit: x.credit ?? undefined, captionMl: x.captionMl ?? undefined, captionEn: x.captionEn ?? undefined })); break;
  }
  return { ok: true, items };
}

// ───────────── draft preview data (any status; admin only — never exposed publicly) ─────────────
export async function getArticlePreview(_actor: Actor, articleId: string) {
  const a = await db.article.findUnique({
    where: { id: articleId },
    include: {
      era: true, topic: true, audio: true, cover: true, translations: true,
      references: { include: { reference: true }, orderBy: { order: "asc" } },
      people: { include: { person: true } }, events: { include: { event: true } }, places: { include: { place: true } }, glossary: { include: { term: true } },
      reviews: { where: { verdict: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 1, include: { reviewer: { select: { name: true } } } },
    },
  });
  if (!a) return null;
  const ml = a.translations.find((t) => t.lang === "ml"), en = a.translations.find((t) => t.lang === "en");
  const body = (Array.isArray(ml?.body) ? ml.body : []) as unknown as import("@/lib/content/types").Block[];
  const kp = Math.max(ml?.keyPoints.length ?? 0, en?.keyPoints.length ?? 0);
  type Rel = { name: { ml: string; en: string }; href: string };
  const entities: Record<string, Rel> = {};
  const add = (kind: "person" | "event" | "place", slug: string, ml: string, en: string) => { entities[`${kind}:${slug}`] = { name: { ml, en }, href: `/${kind === "person" ? "people" : kind === "event" ? "events" : "places"}/${slug}` }; };
  a.people.forEach((x) => add("person", x.person.slug, x.person.nameMl, x.person.nameEn));
  a.events.forEach((x) => add("event", x.event.slug, x.event.nameMl, x.event.nameEn));
  a.places.forEach((x) => add("place", x.place.slug, x.place.nameMl, x.place.nameEn));
  for (const b of body) {
    if (b.type !== "entity" || entities[`${b.kind}:${b.slug}`]) continue;
    const e = b.kind === "person" ? await db.person.findUnique({ where: { slug: b.slug } }) : b.kind === "event" ? await db.event.findUnique({ where: { slug: b.slug } }) : await db.place.findUnique({ where: { slug: b.slug } });
    if (e) add(b.kind, b.slug, e.nameMl, e.nameEn);
  }
  const approval = a.reviews[0];
  return {
    slug: a.slug, status: a.status, demo: a.isDemo, readingMinutes: a.readingMinutes, audioUrl: a.audio?.url, cover: a.cover ? publicPicture(a.cover) : undefined,
    title: { ml: ml?.title ?? "", en: en?.title ?? "" }, summary: { ml: ml?.summary ?? "", en: en?.summary ?? "" },
    keyPoints: Array.from({ length: kp }, (_, i) => ({ ml: ml?.keyPoints[i] ?? "", en: en?.keyPoints[i] ?? "" })),
    kicker: { ml: [a.era.nameMl, a.topic?.nameMl].filter(Boolean).join(" · "), en: [a.era.nameEn, a.topic?.nameEn].filter(Boolean).join(" · ") },
    body, entities,
    glossary: Object.fromEntries(a.glossary.map((g) => [g.term.slug, { term: { ml: g.term.termMl, en: g.term.termEn }, short: { ml: g.term.shortMl, en: g.term.shortEn ?? g.term.shortMl } }])),
    references: a.references.map((r) => ({ id: r.reference.id, kind: (r.reference.kind === "WEB" ? "BOOK" : r.reference.kind) as "QURAN" | "HADITH" | "BOOK", title: r.reference.title, author: r.reference.author ?? undefined, volume: r.reference.volume ?? undefined, page: r.reference.page ?? undefined, no: r.reference.number ?? undefined, disputed: r.reference.disputed })),
    reviewedBy: approval?.reviewer.name ? { name: approval.reviewer.name, date: approval.createdAt.toISOString().slice(0, 10) } : undefined,
    people: a.people.map((x) => `person:${x.person.slug}`), events: a.events.map((x) => `event:${x.event.slug}`), places: a.places.map((x) => `place:${x.place.slug}`),
  };
}
