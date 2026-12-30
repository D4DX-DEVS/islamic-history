// Adds the glossary terms in scripts/books/millat-glossary.json. Every meaning is a sentence of
// Millat_e_Islamiyah_Malayalam.docx, word for word, reviewed before it was added.
//
//   npx tsx scripts/import-glossary.mts                   dry run: checks the list against the book in the database, writes nothing
//   npx tsx scripts/import-glossary.mts --apply           writes to the database in MONGODB_URI, then reads it back and compares
//   npx tsx scripts/import-glossary.mts --undo <file>     removes exactly the terms one --apply created
//
// Only adds records. The book gives no English names, so termEn stays empty.
import crypto from "node:crypto";
import fs from "node:fs";
import { PrismaClient } from "@prisma/client";
import { romanize } from "../src/lib/search/phonetic";
import { slugify } from "./books/millat-plan.mts";
import { loadDotEnv } from "./mongo/env.mts";

type Term = { term: string; meaning: string; chapter: number };
type Manifest = { host: string; ids: string[] };
const args = process.argv.slice(2);
const undo = args.includes("--undo") ? args[args.indexOf("--undo") + 1] : null;
loadDotEnv();
const host = (process.env.MONGODB_URI ?? "").replace(/^mongodb(\+srv)?:\/\//, "").split("/")[0].split("@").pop() ?? "";
const db = new PrismaClient();
const letters = (s: string) => s.replace(/\[\^\d+\]/g, "").replace(/[^\p{L}\p{M}\p{N}]/gu, "");

async function check(terms: Term[], slugs: string[]) {
  const problems: string[] = [];
  if (new Set(slugs).size !== terms.length || slugs.some((s) => !s)) problems.push("Web addresses (slugs) are empty or repeated");
  const chapters = await db.bookChapter.findMany({ where: { book: { slug: "millat-e-islamiyah" } }, include: { subheadings: { orderBy: { sortOrder: "asc" } } } });
  const text = new Map(chapters.map((c) => [c.number, letters([c.description, ...c.subheadings.map((s) => s.body)].join(" "))]));
  for (const t of terms) if (!text.get(t.chapter)?.includes(letters(t.meaning))) problems.push(`${t.term}: the meaning is not in chapter ${t.chapter}`);
  const used = await db.glossaryTerm.findMany({ where: { OR: [{ slug: { in: slugs } }, { termMl: { in: terms.map((t) => t.term) } }] }, select: { termMl: true } });
  if (used.length) problems.push(`Already in the glossary: ${used.map((u) => u.termMl).join(", ")}`);
  if (problems.length) throw new Error(problems.join("\n"));
}

async function apply(terms: Term[], slugs: string[]) {
  const data = terms.map((t, i) => ({ id: `c${crypto.randomBytes(12).toString("hex")}`, slug: slugs[i], termMl: t.term, termEn: "", shortMl: t.meaning }));
  const ids = data.map((d) => d.id);
  fs.mkdirSync("backups", { recursive: true });
  const path = `backups/import-glossary-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  fs.writeFileSync(path, JSON.stringify({ host, ids } satisfies Manifest));
  try {
    await db.glossaryTerm.createMany({ data });
    await db.auditLog.create({ data: { actorId: null, action: "glossary.import", entity: "GlossaryTerm", entityId: ids[0], detail: { source: "Millat_e_Islamiyah_Malayalam.docx", terms: data.length } } });
  } catch (e) {
    await db.glossaryTerm.deleteMany({ where: { id: { in: ids } } });
    throw e;
  }
  const stored = new Map((await db.glossaryTerm.findMany({ where: { id: { in: ids } } })).map((r) => [r.id, r]));
  if (data.some((d) => stored.get(d.id)?.termMl !== d.termMl || stored.get(d.id)?.shortMl !== d.shortMl)) throw new Error(`Stored terms differ from the list. Undo file: ${path}`);
  console.log(`Added and verified ${stored.size} terms. Undo file: ${path}`);
}

try {
  if (undo) {
    const m = JSON.parse(fs.readFileSync(undo, "utf8")) as Manifest;
    if (m.host !== host) throw new Error("This undo file belongs to another database");
    console.log(`Removed ${(await db.glossaryTerm.deleteMany({ where: { id: { in: m.ids } } })).count} terms`);
  } else {
    const terms = JSON.parse(fs.readFileSync(new URL("./books/millat-glossary.json", import.meta.url), "utf8")) as Term[];
    const slugs = terms.map((t) => slugify(romanize(t.term)));
    await check(terms, slugs);
    console.log(`${terms.length} terms, all found in the book`);
    if (args.includes("--apply")) { console.log(`Writing to ${host}`); await apply(terms, slugs); }
    else console.log("Dry run only. Add --apply to write.");
  }
} finally {
  await db.$disconnect();
}
