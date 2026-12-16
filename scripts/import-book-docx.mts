// Imports a book from a Word .docx into the Books section (Book, Introduction, Chapters, Sub-headings, Footnotes).
// Dry run by default (prints the structure it found); add --apply to write. Never touches other content.
//
//   npx tsx scripts/import-book-docx.mts <file.docx> --slug millat-e-islamiyah [--title-en "..."] [--author-en "..."] [--unpublished] [--apply] [--replace]
//
// --replace deletes an existing book with the same slug (and its chapters) first; without it an existing slug is refused.
import { PrismaClient } from "@prisma/client";
import { loadDotEnv } from "./mongo/env.mts";
import { parseBookDocx } from "./books/docx-book.mts";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a) => a.toLowerCase().endsWith(".docx"));
const slug = opt("slug");
if (!file || !slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
  console.error('Usage: npx tsx scripts/import-book-docx.mts <file.docx> --slug my-book [--title-en "..."] [--author-en "..."] [--unpublished] [--apply] [--replace]');
  process.exit(1);
}

const book = parseBookDocx(file);
const subs = book.chapters.reduce((n, c) => n + c.subheadings.length, 0);
const notes = (book.intro?.footnotes.length ?? 0) + book.chapters.reduce((n, c) => n + c.footnotes.length, 0);
console.log(`Title: ${book.titleMl}\nAuthor: ${book.authorMl ?? "-"}`);
if (book.intro) console.log(`Introduction: ${book.intro.titleMl} | ${(book.intro.body.match(/^---/gm) ?? []).length} parts | ${book.intro.body.length} chars | signature: ${book.intro.signature ?? "-"} | ${book.intro.footnotes.length} footnotes`);
for (const c of book.chapters) console.log(`  Chapter ${String(c.number).padStart(2)}: ${c.nameMl} | ${c.subheadings.length} sub-headings | ${c.footnotes.length} footnotes | description ${c.description.length} chars`);
console.log(`Totals: ${book.chapters.length} chapters, ${subs} sub-headings, ${notes} footnotes`);
for (const w of book.warnings) console.log(`WARNING: ${w}`);
if (!book.titleMl || !book.chapters.length) { console.error("Nothing to import (no title or no chapters found)."); process.exit(1); }
if (!flag("apply")) { console.log("\nDry run only. Add --apply to write to the database."); process.exit(0); }

loadDotEnv();
const db = new PrismaClient();
try {
  const existing = await db.book.findUnique({ where: { slug }, select: { id: true } });
  if (existing && !flag("replace")) throw new Error(`A book with slug "${slug}" already exists. Use --replace to overwrite it.`);
  if (existing) await db.book.delete({ where: { id: existing.id } }); // introduction, chapters, sub-headings, footnotes cascade

  const created = await db.book.create({
    data: { slug, titleMl: book.titleMl, titleEn: opt("title-en") ?? null, authorMl: book.authorMl, authorEn: opt("author-en") ?? null, published: !flag("unpublished") },
    select: { id: true },
  });
  if (book.intro) {
    const i = await db.bookIntro.create({ data: { bookId: created.id, titleMl: book.intro.titleMl, titleEn: "Introduction", body: book.intro.body, signature: book.intro.signature }, select: { id: true } });
    if (book.intro.footnotes.length) await db.bookFootnote.createMany({ data: book.intro.footnotes.map((f) => ({ introId: i.id, number: f.number, text: f.text })) });
  }
  for (const c of book.chapters) {
    const ch = await db.bookChapter.create({ data: { bookId: created.id, number: c.number, nameMl: c.nameMl, description: c.description }, select: { id: true } });
    if (c.subheadings.length) await db.bookSubheading.createMany({ data: c.subheadings.map((s, k) => ({ chapterId: ch.id, sortOrder: k, headingMl: s.headingMl, body: s.body })) });
    if (c.footnotes.length) await db.bookFootnote.createMany({ data: c.footnotes.map((f) => ({ chapterId: ch.id, number: f.number, text: f.text })) });
  }
  await db.auditLog.create({ data: { actorId: null, action: "book.import", entity: "Book", entityId: created.id, detail: { slug, chapters: book.chapters.length, subheadings: subs, footnotes: notes, replaced: !!existing } } });
  const check = await db.book.findUnique({ where: { id: created.id }, select: { _count: { select: { chapters: true } }, chapters: { select: { _count: { select: { subheadings: true, footnotes: true } } } }, intro: { select: { _count: { select: { footnotes: true } } } } } });
  const dbSubs = check!.chapters.reduce((n, c) => n + c._count.subheadings, 0), dbNotes = (check!.intro?._count.footnotes ?? 0) + check!.chapters.reduce((n, c) => n + c._count.footnotes, 0);
  console.log(`\nImported "${slug}": ${check!._count.chapters} chapters, ${dbSubs} sub-headings, ${dbNotes} footnotes (expected ${book.chapters.length}/${subs}/${notes}).`);
  if (check!._count.chapters !== book.chapters.length || dbSubs !== subs || dbNotes !== notes) throw new Error("Count mismatch after import");
} finally {
  await db.$disconnect();
}
