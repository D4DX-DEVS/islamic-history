// DEMO SEED. Loads the sample fixtures into PostgreSQL. All content is placeholder, flagged isDemo, and not verified history.
// Run: npm run db:seed   (idempotent: wipes content tables first, keeps nothing user-generated — local dev only)
import { PrismaClient, type ArticleStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import * as F from "../src/lib/content/fixtures";
import type { L10n } from "../src/lib/content/types";

const db = new PrismaClient();
const must = <T>(v: T | undefined | null, what: string): T => { if (v == null) throw new Error(`seed: missing ${what}`); return v; };

async function wipe() {
  if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed in production");
  // Order: children first. Users are upserted (not wiped) so local logins survive re-seeding.
  for (const m of ["answer", "question", "quizAttempt", "learningPathItem", "pathProgress", "learningPath", "quiz", "mapMarker", "mapRoute", "historicalMap",
    "timelineItem", "articleGlossary", "glossaryTerm", "articleReference", "referenceLink", "reference", "articlePerson", "articleEvent", "articlePlace",
    "articleReview", "articleVersion", "articleTranslation", "feedback", "article", "eventPerson", "event", "dynastyRuler", "dynasty", "personRelation",
    "personTeacher", "person", "place", "topic", "era", "banner", "auditLog"] as const)
    await (db[m] as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
}

async function main() {
  await wipe();

  // ── users (local dev logins; passwords from env, never real) ──
  const seedPassword = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!seedPassword || seedPassword.length < 12) throw new Error("Set SEED_SUPER_ADMIN_PASSWORD (min 12 chars) in .env before seeding: it is the password of the demo CMS accounts.");
  const pw = await bcrypt.hash(seedPassword, 12);
  const roles = [
    ["SEED_SUPER_ADMIN_EMAIL", "SUPER_ADMIN", "Super Admin"], [null, "CONTENT_EDITOR", "Demo Editor", "editor@local.test"],
    [null, "TRANSLATOR", "Demo Translator", "translator@local.test"], [null, "SCHOLARLY_REVIEWER", "Demo Reviewer", "reviewer@local.test"],
    [null, "PUBLISHER", "Demo Publisher", "publisher@local.test"],
  ] as const;
  for (const [envKey, role, name, email] of roles) {
    const e = (envKey ? process.env[envKey] : email) ?? "admin@local.test";
    await db.user.upsert({ where: { email: e }, update: { adminRole: role, name }, create: { email: e, name, adminRole: role, passwordHash: pw, emailVerified: new Date() } });
  }
  const editor = must(await db.user.findUnique({ where: { email: "editor@local.test" } }), "editor");

  // ── eras / topics ──
  const eraId: Record<string, string> = {};
  for (const e of F.eras) {
    const r = await db.era.create({ data: { slug: e.slug, sortOrder: e.order, nameMl: e.name.ml, nameEn: e.name.en, introMl: e.intro.ml, introEn: e.intro.en, startHijri: e.startHijri, endHijri: e.endHijri, startGreg: e.startGreg, endGreg: e.endGreg, featured: !!e.featured } });
    eraId[e.slug] = r.id;
  }
  const topicId: Record<string, string> = {};
  for (const [i, t] of F.topics.entries()) topicId[t.slug] = (await db.topic.create({ data: { slug: t.slug, eraId: must(eraId[t.eraSlug], "era"), nameMl: t.name.ml, nameEn: t.name.en, sortOrder: i } })).id;

  // ── places / people / events / dynasties ──
  const placeId: Record<string, string> = {};
  for (const p of F.places) placeId[p.slug] = (await db.place.create({ data: { slug: p.slug, nameMl: p.name.ml, nameEn: p.name.en, nameAr: p.nameAr, region: p.region, lat: p.lat, lng: p.lng, descriptionMl: p.description.ml, descriptionEn: p.description.en, isDemo: true } })).id;
  const personId: Record<string, string> = {};
  for (const p of F.people) personId[p.slug] = (await db.person.create({ data: { slug: p.slug, nameMl: p.name.ml, nameEn: p.name.en, nameAr: p.nameAr, alternateNames: p.alternateNames, kunya: p.kunya, category: p.category, birthHijri: p.birthHijri, deathHijri: p.deathHijri, birthGreg: p.birthGreg, deathGreg: p.deathGreg, roleMl: p.role.ml, roleEn: p.role.en, bioMl: p.bio.ml, bioEn: p.bio.en, isDemo: true } })).id;
  const eventId: Record<string, string> = {};
  for (const e of F.events) eventId[e.slug] = (await db.event.create({ data: { slug: e.slug, eraId: eraId[e.eraSlug], nameMl: e.name.ml, nameEn: e.name.en, type: e.type, region: e.region, yearHijri: e.yearHijri, hijriMonth: e.hijriMonth, hijriDay: e.hijriDay, yearGreg: e.yearGreg, placeId: e.placeSlug ? placeId[e.placeSlug] : undefined, descriptionMl: e.description.ml, descriptionEn: e.description.en, causesMl: e.causes?.ml, causesEn: e.causes?.en, outcomeMl: e.outcome?.ml, outcomeEn: e.outcome?.en, significanceMl: e.significance?.ml, significanceEn: e.significance?.en, isDemo: true } })).id;
  for (const e of F.events) {
    for (const ps of e.personSlugs) await db.eventPerson.create({ data: { eventId: eventId[e.slug], personId: must(personId[ps], ps) } });
    if (e.inTimeline) await db.timelineItem.create({ data: { eventId: eventId[e.slug], eraId: eraId[e.eraSlug], yearHijri: e.yearHijri, yearGreg: e.yearGreg, type: e.type, region: e.region, sortOrder: e.yearHijri ?? 0 } });
  }
  for (const d of F.dynasties) await db.dynasty.create({ data: { slug: d.slug, eraId: d.eraSlug ? eraId[d.eraSlug] : undefined, nameMl: d.name.ml, nameEn: d.name.en, startHijri: d.startHijri, endHijri: d.endHijri, capital: d.capital, descriptionMl: d.description.ml, descriptionEn: d.description.en } });

  // ── glossary ──
  const termId: Record<string, string> = {};
  for (const g of F.glossary) termId[g.slug] = (await db.glossaryTerm.create({ data: { slug: g.slug, termMl: g.term.ml, termEn: g.term.en, termAr: g.termAr, shortMl: g.short.ml, shortEn: g.short.en } })).id;

  // ── articles (published demo) + extra workflow-state demos for the CMS ──
  const articleId: Record<string, string> = {};
  const mk = async (a: (typeof F.articles)[number], status: ArticleStatus, slug = a.slug, suffix = "") => {
    const row = await db.article.create({ data: {
      slug, status, isDemo: true, eraId: must(eraId[a.eraSlug], "era"), topicId: a.topicSlug ? topicId[a.topicSlug] : undefined, sortOrder: a.order + (suffix ? 100 : 0),
      readingMinutes: a.readingMinutes, dailyStory: !!a.dailyStory && !suffix, publishedAt: status === "PUBLISHED" ? new Date(a.publishedAt) : null, createdById: editor.id,
      translations: { create: (["ml", "en"] as const).map((lang) => ({ lang, title: a.title[lang] + suffix, summary: a.summary[lang], keyPoints: a.keyPoints.map((k: L10n) => k[lang]), body: a.body.map((b) => b) as object, status: "DONE" as const })) },
    } });
    articleId[slug] = row.id;
    return row;
  };
  for (const a of F.articles) await mk(a, "PUBLISHED");
  // Extra demo rows so the CMS workflow board has every state (Step 7). Not shown publicly.
  const tpl = must(F.articles[0], "template");
  for (const [slug, st] of [["demo-draft", "DRAFT"], ["demo-in-review", "IN_REVIEW"], ["demo-approved", "APPROVED"], ["demo-changes", "CHANGES_REQUESTED"]] as const)
    await mk({ ...tpl, order: 90 }, st, slug, ` (${st})`);

  for (const a of F.articles) {
    const id = articleId[a.slug];
    for (const s of a.personSlugs) await db.articlePerson.create({ data: { articleId: id, personId: must(personId[s], s) } });
    for (const s of a.eventSlugs) await db.articleEvent.create({ data: { articleId: id, eventId: must(eventId[s], s) } });
    for (const s of a.placeSlugs) await db.articlePlace.create({ data: { articleId: id, placeId: must(placeId[s], s) } });
    for (const s of a.glossarySlugs) await db.articleGlossary.create({ data: { articleId: id, termId: must(termId[s], s) } });
  }
  // fixture back-links not covered above
  for (const p of F.people) for (const s of p.articleSlugs) await db.articlePerson.upsert({ where: { articleId_personId: { articleId: articleId[s], personId: personId[p.slug] } }, update: {}, create: { articleId: articleId[s], personId: personId[p.slug] } });
  for (const e of F.events) for (const s of e.articleSlugs) await db.articleEvent.upsert({ where: { articleId_eventId: { articleId: articleId[s], eventId: eventId[e.slug] } }, update: {}, create: { articleId: articleId[s], eventId: eventId[e.slug] } });
  for (const g of F.glossary) for (const s of g.articleSlugs) await db.articleGlossary.upsert({ where: { articleId_termId: { articleId: articleId[s], termId: termId[g.slug] } }, update: {}, create: { articleId: articleId[s], termId: termId[g.slug] } });

  // ── maps ──
  for (const m of F.maps) {
    const row = await db.historicalMap.create({ data: { slug: m.slug, eraId: m.eraSlug ? eraId[m.eraSlug] : undefined, nameMl: m.name.ml, nameEn: m.name.en, centerLat: m.centerLat, centerLng: m.centerLng, zoom: m.zoom } });
    for (const p of m.pins) await db.mapMarker.create({ data: { mapId: row.id, eventId: p.eventSlug ? eventId[p.eventSlug] : undefined, placeId: p.placeSlug ? placeId[p.placeSlug] : undefined, labelMl: p.label.ml, labelEn: p.label.en, lat: p.lat, lng: p.lng } });
    for (const r of m.routes) await db.mapRoute.create({ data: { mapId: row.id, nameMl: r.name.ml, nameEn: r.name.en, kind: r.kind, path: r.path } });
  }

  // ── quizzes ──
  const quizId: Record<string, string> = {};
  for (const q of F.quizzes) {
    const row = await db.quiz.create({ data: { slug: q.slug, titleMl: q.title.ml, titleEn: q.title.en, articleId: q.articleSlug ? articleId[q.articleSlug] : undefined, isDemo: true } });
    quizId[q.slug] = row.id;
    for (const [i, qu] of q.questions.entries()) {
      const base = { quizId: row.id, type: qu.type, promptMl: qu.prompt.ml, promptEn: qu.prompt.en, explanationMl: qu.explanation.ml, explanationEn: qu.explanation.en, sortOrder: i, linkArticleId: qu.articleSlug ? articleId[qu.articleSlug] : undefined };
      const answers =
        qu.type === "MCQ" ? qu.options.map((o, k) => ({ textMl: o.text.ml, textEn: o.text.en, isCorrect: o.id === qu.correct, sortOrder: k }))
        : qu.type === "TRUE_FALSE" ? [{ textMl: "ശരി", textEn: "True", isCorrect: qu.correct, sortOrder: 0 }, { textMl: "തെറ്റ്", textEn: "False", isCorrect: !qu.correct, sortOrder: 1 }]
        : qu.type === "MATCH_PAIRS" ? qu.pairs.map((p, k) => ({ textMl: p.left.ml, textEn: p.left.en, matchMl: p.right.ml, matchEn: p.right.en, isCorrect: true, sortOrder: k }))
        : qu.items.map((it, k) => ({ textMl: it.ml, textEn: it.en, isCorrect: true, sortOrder: k }));
      await db.question.create({ data: { ...base, answers: { create: answers } } });
    }
  }

  // ── learning paths ──
  for (const p of F.paths) await db.learningPath.create({ data: { slug: p.slug, titleMl: p.title.ml, titleEn: p.title.en, descriptionMl: p.description.ml, descriptionEn: p.description.en, certificate: p.certificate, featured: !!p.featured, isDemo: true,
    items: { create: p.items.map((it, i) => ({ sortOrder: i, articleId: it.kind === "article" ? articleId[it.slug] : undefined, quizId: it.kind === "quiz" ? quizId[it.slug] : undefined })) } } });

  await db.appSetting.upsert({ where: { key: "hijriAdjustDays" }, update: {}, create: { key: "hijriAdjustDays", value: 0 } });
  console.log("Seeded DEMO content:", { eras: F.eras.length, articles: F.articles.length + 4, people: F.people.length, events: F.events.length });
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
