// Imports Millat_e_Islamiyah_Malayalam.docx into every section of the site: the book (introduction, chapters, sub-headings,
// footnotes), eras, topics, articles, people, dynasties, events, timeline and places, with the links between them.
//
//   npx tsx scripts/import-millat.mts <file.docx>             dry run: checks the file against the map, writes nothing
//   npx tsx scripts/import-millat.mts <file.docx> --apply     writes to the database in MONGODB_URI, then reads it back and compares
//   npx tsx scripts/import-millat.mts <file.docx> --verify    only reads back and compares
//   npx tsx scripts/import-millat.mts --undo <manifest.json>  removes exactly the records one --apply created
//
// Only adds records. It stops before writing when any of its web addresses (slugs) is already in use, so it can never
// create duplicates or change existing content.
import crypto from "node:crypto";
import fs from "node:fs";
import { Prisma, PrismaClient } from "@prisma/client";
import { articleFromSubheading } from "../src/lib/books/article-body";
import { plainText, readingMinutes } from "../src/lib/books/format";
import { buildPlan, type Plan } from "./books/millat-plan.mts";
import { loadDotEnv } from "./mongo/env.mts";

const args = process.argv.slice(2);
const file = args.find((a) => a.toLowerCase().endsWith(".docx"));
const undo = args.includes("--undo") ? args[args.indexOf("--undo") + 1] : null;
type Manifest = { host: string; createdAt: string; ids: Record<string, string[]> };
// Children first, so nothing is left pointing at a removed record.
const ORDER = ["bookFootnote", "bookSubheading", "bookChapter", "bookIntro", "book", "articleReference", "articlePerson", "articleEvent", "articleTranslation", "timelineItem", "eventPerson", "article", "event", "dynastyRuler", "dynasty", "place", "person", "reference", "topic", "era"];

loadDotEnv();
const host = (process.env.MONGODB_URI ?? "").replace(/^mongodb(\+srv)?:\/\//, "").split("/")[0].split("@").pop() ?? "";
const db = new PrismaClient();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const model = (m: string) => (db as any)[m];
const id = () => `c${crypto.randomBytes(12).toString("hex")}`;

async function remove(m: Manifest) {
  if (m.host !== host) throw new Error(`That import was made in another database (${m.host}); this one is ${host}`);
  for (const k of ORDER) if (m.ids[k]?.length) console.log(`  ${k}: ${(await model(k).deleteMany({ where: { id: { in: m.ids[k] } } })).count} removed`);
}

async function apply(p: Plan) {
  const taken = (await Promise.all(Object.entries({
    era: p.eras, topic: p.chapters.map((c) => ({ slug: c.topic })), article: p.articles, person: p.people, event: p.events, place: p.places, dynasty: p.dynasties, book: [p.book],
  }).map(async ([k, l]) => (await model(k).findMany({ where: { slug: { in: l.map((x) => x.slug) } }, select: { slug: true } })).map((r: { slug: string }) => `${k}/${r.slug}`)))).flat();
  if (taken.length) throw new Error(`Already in the database, nothing written: ${taken.slice(0, 8).join(", ")}${taken.length > 8 ? ` and ${taken.length - 8} more` : ""}`);

  const rows: Record<string, Record<string, unknown>[]> = Object.fromEntries(ORDER.map((k) => [k, []]));
  const add = (k: string, d: Record<string, unknown>) => { const r = { id: id(), ...d }; rows[k].push(r); return r.id; };
  const ids = <T extends { slug: string }>(k: string, list: T[], f: (x: T, i: number) => Record<string, unknown>) => new Map(list.map((x, i) => [x.slug, add(k, { slug: x.slug, ...f(x, i) })]));
  const now = new Date();

  const era = ids("era", p.eras, (e) => ({ nameMl: e.nameMl, nameEn: e.nameEn, introMl: e.introMl, ...e.years, sortOrder: e.sortOrder, featured: true, published: true }));
  const topic = new Map(p.chapters.map((c) => [c.number, add("topic", { slug: c.topic, eraId: era.get(c.era), nameMl: c.nameMl, nameEn: c.nameEn, sortOrder: c.number })]));
  const person = ids("person", p.people, ({ at: _at, slug: _s, ...x }) => ({ ...x, alternateNames: [] }));
  const place = ids("place", p.places, (x) => ({ nameMl: x.nameMl, nameEn: x.nameEn, descriptionMl: x.descriptionMl }));
  const dynasty = ids("dynasty", p.dynasties, (d) => ({ nameMl: d.nameMl, nameEn: d.nameEn, eraId: era.get(d.era), startHijri: d.years.startHijri, endHijri: d.years.endHijri }));
  for (const d of p.dynasties) d.rulers.forEach((r, order) => add("dynastyRuler", { dynastyId: dynasty.get(d.slug), personId: person.get(r), order }));
  const event = ids("event", p.events, ({ at: _at, slug: _s, era: e, people: _p, ...x }) => ({ ...x, eraId: era.get(e) }));
  for (const e of p.events) for (const w of e.people) add("eventPerson", { eventId: event.get(e.slug), personId: person.get(w) });
  // The timeline is ordered by year, so events without a year stay on their own page only.
  for (const [i, e] of p.events.filter((x) => x.yearHijri != null || x.yearGreg != null).entries()) add("timelineItem", { eventId: event.get(e.slug), eraId: era.get(e.era), yearHijri: e.yearHijri, yearGreg: e.yearGreg, type: e.type, sortOrder: i });

  const reference = add("reference", { kind: "BOOK", title: p.book.titleMl, author: p.book.authorMl });
  const article = ids("article", p.articles, (a, i) => ({ eraId: era.get(p.chapters[a.chapter - 1].era), topicId: topic.get(a.chapter), sortOrder: i + 1, readingMinutes: readingMinutes(a.body), status: "PUBLISHED", publishedAt: now }));
  for (const a of p.articles) {
    const articleId = article.get(a.slug);
    add("articleTranslation", { articleId, lang: "ml", title: a.ml, keyPoints: [], body: articleFromSubheading(a.body, p.chapters[a.chapter - 1].footnotes) as unknown as Prisma.InputJsonValue, status: "DONE" });
    add("articleReference", { articleId, referenceId: reference, order: 0 });
    for (const w of a.people) add("articlePerson", { articleId, personId: person.get(w) });
    for (const e of a.events) add("articleEvent", { articleId, eventId: event.get(e) });
  }

  const bookId = add("book", { slug: p.book.slug, titleMl: p.book.titleMl, authorMl: p.book.authorMl, periodNameMl: p.book.periodNameMl, ...p.book.years, published: true, sortOrder: 1, eraIds: [...era.values()], ...noLinks("eraIds") });
  add("bookIntro", { bookId, titleMl: p.intro.titleMl, titleEn: "Introduction", body: p.intro.body });
  for (const c of p.chapters) {
    const inside = <T extends { at: number; slug: string }>(list: T[], map: Map<string, string>) => list.filter((x) => x.at > c.at && x.at < c.end).sort((x, y) => x.at - y.at).map((x) => map.get(x.slug)!);
    const chapterArticles = p.articles.filter((a) => a.chapter === c.number);
    const own = c.subs.filter((s) => s.kind === "P").map((s) => p.people.find((x) => x.nameEn === s.headingEn)!.slug); // rulers listed in another chapter
    const chapterId = add("bookChapter", {
      bookId, number: c.number, nameMl: c.nameMl, nameEn: c.nameEn, summary: c.summary, description: c.description, ...c.years, published: true, ...noLinks(),
      eraIds: [era.get(c.era)], articleIds: chapterArticles.map((a) => article.get(a.slug)), placeIds: inside(p.places, place), eventIds: inside(p.events, event),
      personIds: [...new Set([...own.map((s) => person.get(s)!), ...chapterArticles.flatMap((a) => a.people.map((s) => person.get(s)!)), ...inside(p.people, person)])],
      dynastyIds: p.dynasties.filter((d) => d.ats.some((a) => a > c.at && a < c.end)).map((d) => dynasty.get(d.slug)),
    });
    c.subs.forEach((s, sortOrder) => add("bookSubheading", { chapterId, sortOrder, headingMl: s.headingMl, headingEn: s.headingEn, body: s.body, ...s.years, articleId: s.article ? article.get(s.article) : null }));
    for (const f of c.footnotes) add("bookFootnote", { chapterId, number: f.number, text: f.text });
  }

  const m: Manifest = { host, createdAt: now.toISOString(), ids: Object.fromEntries(Object.entries(rows).map(([k, l]) => [k, l.map((r) => r.id as string)])) };
  fs.mkdirSync("backups", { recursive: true });
  const path = `backups/import-millat-${now.toISOString().replace(/[:.]/g, "-")}.json`;
  fs.writeFileSync(path, JSON.stringify(m));
  try {
    for (const k of [...ORDER].reverse()) if (rows[k].length) console.log(`  ${k}: ${(await model(k).createMany({ data: rows[k] })).count}`);
    await db.auditLog.create({ data: { actorId: null, action: "book.import", entity: "Book", entityId: bookId, detail: { slug: p.book.slug, source: "Millat_e_Islamiyah_Malayalam.docx", ...Object.fromEntries(Object.entries(rows).map(([k, l]) => [k, l.length])) } } });
  } catch (e) {
    console.error("Import failed, removing what was written:");
    await remove(m);
    throw e;
  }
  console.log(`Undo file: ${path}`);
}
function noLinks(...except: string[]) {
  return Object.fromEntries(["eraIds", "articleIds", "placeIds", "eventIds", "timelineIds", "mapIds", "personIds", "dynastyIds"].filter((k) => !except.includes(k)).map((k) => [k, []]));
}

/** Reads the book back and compares it with the Word file character by character, then checks every link. */
async function verify(p: Plan): Promise<boolean> {
  const problems: string[] = [];
  const squash = (s: string) => s.replace(/\*+/g, "").replace(/\s+/g, "");
  const b = await db.book.findUnique({ where: { slug: p.book.slug }, include: { intro: true, chapters: { orderBy: { number: "asc" }, include: { subheadings: { orderBy: { sortOrder: "asc" } }, footnotes: true } } } });
  if (!b?.intro) throw new Error("The book is not in this database");
  const same = (label: string, stored: string, from: number, to: number) => {
    const x = squash(stored), y = squash(p.sourceText.slice(from, to).join(""));
    if (x !== y) { let i = 0; while (x[i] === y[i]) i++; problems.push(`${label}: text differs at character ${i}: "${x.slice(i, i + 40)}" / file "${y.slice(i, i + 40)}"`); }
    return y.length;
  };
  const unformat = (s: string) => s.replace(/^(---|>|###|\|) ?/gm, "");
  const refs = (s: string) => squash(s).replace(/\[\^(\d+)\]/g, "[^$1]");
  let chars = same("Introduction", refs(unformat(b.intro.body)).replace(/(?<=:)1\.(?=ദുനിയാ)|(?<=\))[234]\./g, ""), p.introAt, p.chapters[0].at);
  b.chapters.forEach((c, i) => { chars += same(`Chapter ${c.number}`, refs([c.nameMl, unformat(c.description), ...c.subheadings.flatMap((s) => [s.headingMl, unformat(s.body)])].join("\n")), p.chapters[i].at, p.chapters[i].end); });
  const front = [b.titleMl, b.periodNameMl, "ഉള്ളടക്കം", b.intro.titleMl].join("");
  if (squash(front) !== squash(p.sourceText.slice(0, 7).join(""))) problems.push("Front matter differs");
  if (b.chapters.some((c, i) => c.summary !== p.chapters[i].summary)) problems.push("A chapter outline differs");
  const fn = b.chapters.flatMap((c) => c.footnotes);
  if (fn.length !== p.notes.size || fn.some((f) => p.notes.get(f.number) !== f.text)) problems.push(`Footnotes: ${fn.length} stored, ${p.notes.size} in the file`);

  // Links: every id must exist, and every record must be reachable from its chapter.
  const kinds = { eraIds: "era", articleIds: "article", placeIds: "place", eventIds: "event", personIds: "person", dynastyIds: "dynasty" } as const;
  for (const [f, m] of Object.entries(kinds)) {
    const linked = [...b.chapters.flatMap((c) => (c as unknown as Record<string, string[]>)[f])], all: { id: string; slug: string }[] = await model(m).findMany({ select: { id: true, slug: true } });
    const have = new Set(all.map((x) => x.id)), used = new Set(linked);
    if (linked.some((x) => !have.has(x))) problems.push(`${f}: a link points to nothing`);
    if (b.chapters.some((c) => { const l = (c as unknown as Record<string, string[]>)[f]; return new Set(l).size !== l.length; })) problems.push(`${f}: the same link twice in one chapter`);
    const ours = new Set({ era: p.eras, article: p.articles, place: p.places, event: p.events, person: p.people, dynasty: p.dynasties }[m].map((x) => x.slug));
    const lost = all.filter((x) => ours.has(x.slug) && !used.has(x.id));
    if (lost.length) problems.push(`${m}: not linked from any chapter: ${lost.map((x) => x.slug).slice(0, 5).join(", ")}`);
    console.log(`  ${m}: ${ours.size} records, ${linked.length} chapter links`);
  }
  // Articles hold exactly the text of their sub-heading; titles + texts are unique.
  const tr = new Map((await db.articleTranslation.findMany({ where: { lang: "ml" }, select: { articleId: true, title: true, body: true } })).map((t) => [t.articleId, t]));
  const seen = new Set<string>();
  for (const c of b.chapters) for (const s of c.subheadings.filter((x) => x.articleId)) {
    const t = tr.get(s.articleId!), text = t && (t.body as { id: string; text: { ml: string } }[]).filter((x) => !x.id.startsWith("fn-")).map((x) => x.text.ml).join("");
    if (!t || t.title !== s.headingMl || squash(text!).replace(/\[\d+\]/g, "") !== squash(plainText(s.body))) problems.push(`Article for "${s.headingMl}" differs from its sub-heading`);
    if (text) { if (seen.has(text)) problems.push(`Two articles have the same text: ${s.headingMl}`); seen.add(text); }
  }
  console.log(`  compared ${chars.toLocaleString("en")} characters of the file, ${fn.length} footnotes, ${seen.size} articles`);
  for (const x of problems) console.error(`PROBLEM: ${x}`);
  return problems.length === 0;
}

try {
  if (undo) await remove(JSON.parse(fs.readFileSync(undo, "utf8")) as Manifest);
  else {
    if (!file) throw new Error("Usage: npx tsx scripts/import-millat.mts <file.docx> [--apply | --verify]");
    const p = buildPlan(file);
    const subs = p.chapters.flatMap((c) => c.subs);
    console.log(`${p.eras.length} eras, ${p.chapters.length} chapters/topics, ${subs.length} sub-headings, ${p.articles.length} articles, ${p.people.length} people, ${p.dynasties.length} dynasties, ${p.events.length} events, ${p.places.length} places, ${p.notes.size} footnotes`);
    if (args.includes("--apply")) { console.log(`Writing to ${host}`); await apply(p); }
    if (args.includes("--apply") || args.includes("--verify")) {
      const ok = await verify(p);
      console.log(ok ? "Verified: the database matches the file." : "NOT verified.");
      if (!ok) process.exitCode = 1;
    } else console.log("Dry run only. Add --apply to write.");
  }
} finally {
  await db.$disconnect();
}
