// Reads Millat_e_Islamiyah_Malayalam.docx and builds every record to import, without touching a database.
// Text is copied word for word. Anything in the map (millat-map.mts) that does not match the file stops the import.
import { inline, joinLines, plain, readDocx, type Line, type Para } from "./docx-book.mts";
import { ARTICLE_EVENTS, CHAPTERS, CITIES, ERAS, EVENTS, PEOPLE, REIGN_ONLY, RULERS, SUBHEADINGS, type YearsTuple } from "./millat-map.mts";

export const BOOK_SLUG = "millat-e-islamiyah";
type Years = { startHijri: number | null; endHijri: number | null; startGreg: number | null; endGreg: number | null };
type Life = { birthHijri: number | null; birthGreg: number | null; deathHijri: number | null; deathGreg: number | null };
export type PersonPlan = Life & { slug: string; nameEn: string; nameMl: string; category: string; roleMl: string | null; bioMl: string; at: number };
export type EventPlan = {
  slug: string; nameEn: string; nameMl: string; type: string; at: number; era: string; descriptionMl: string; people: string[];
  yearHijri: number | null; hijriMonth: number | null; hijriDay: number | null; yearGreg: number | null; gregMonth: number | null; gregDay: number | null;
};
export type SubPlan = { at: number; end: number; kind: string; headingMl: string; headingEn: string; body: string; years: Years; article: string | null };
export type ChapterPlan = { number: number; at: number; end: number; nameMl: string; nameEn: string; summary: string; description: string; years: Years; era: string; topic: string; subs: SubPlan[]; footnotes: { number: number; text: string }[] };

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const NO_YEARS: Years = { startHijri: null, endHijri: null, startGreg: null, endGreg: null };
const NO_LIFE: Life = { birthHijri: null, birthGreg: null, deathHijri: null, deathGreg: null };
const tuple = (y: YearsTuple | null): Years => (y ? { startHijri: y[0], endHijri: y[1], startGreg: y[2], endGreg: y[3] } : { ...NO_YEARS });
const num = (s: string | undefined) => (s ? Number(s) : null);
const need = <T,>(v: T | null | undefined, msg: string): T => { if (v == null || v === (false as unknown)) throw new Error(msg); return v; };

/** "(ഹി. 80 / ക്രി. 699 – ഹി. 150 / ക്രി. 767)", "(ഹി. 14 – 94)", "(ക്രി. 1214 – 1294)", "(… മുതൽ … വരെ)" → start and end. */
export function yearsIn(text: string): Years | null {
  const m = text.match(/\((?:ഹി|ക്രി)\. \d[^()]*\)/);
  if (!m) return null;
  const between = m[0].match(/^\(ക്രി\. (\d+)-നും (\d+)-നും/);
  if (between) return { ...NO_YEARS, startGreg: +between[1], endGreg: +between[2] };
  const parts = m[0].slice(1, -1).split(/\s*[–—-]\s*|\s*മുതൽ:?\s*/);
  const out: Years = { ...NO_YEARS };
  // "ഹി. 41 – 132 / ക്രി. 661 – 750": each calendar has its own range.
  const own = m[0].match(/ഹി\. (\d+) – (\d+) \/ ക്രി\. (\d+) – (\d+)/);
  if (own) return { startHijri: +own[1], endHijri: +own[2], startGreg: +own[3], endGreg: +own[4] };
  if (parts.length < 2) return null;
  const h = (s: string) => num(s.match(/ഹി\. (\d+)/)?.[1]), g = (s: string) => num(s.match(/ക്രി\. (\d+)/)?.[1]), bare = num(parts[1].match(/^(\d+)/)?.[1]);
  out.startHijri = h(parts[0]); out.startGreg = g(parts[0]);
  out.endHijri = h(parts[1]) ?? (out.startHijri != null ? bare : null); out.endGreg = g(parts[1]) ?? (out.startHijri == null ? bare : null);
  return out;
}

/** Birth and death years in the brackets that follow a name: "(… – …)" or "(മരണം …)". */
function lifeAfter(text: string, name: string): Life {
  // The first mention that is followed by dates (a name can appear earlier in the paragraph without them).
  const m = text.split(name).slice(1).map((rest) => rest.match(/^[^\s()]*(?:\s\(റ\))?\s*(\((?:മരണം )?(?:ഹി|ക്രി)\. [^()]*\))/)).find(Boolean);
  if (!m) return { ...NO_LIFE };
  if (m[1].startsWith("(മരണം")) return { ...NO_LIFE, deathHijri: num(m[1].match(/ഹി\. (\d+)/)?.[1]), deathGreg: num(m[1].match(/ക്രി\. (\d+)/)?.[1]) };
  const y = yearsIn(m[1]);
  return y ? { birthHijri: y.startHijri, birthGreg: y.startGreg, deathHijri: y.endHijri, deathGreg: y.endGreg } : { ...NO_LIFE };
}

const clean = (s: string) => s.replace(/\[\^\d+\]/g, "").trim();
/** Splits into sentences; "ഹി." and "ക്രി." do not end one. */
export const sentences = (s: string) => s.split(/(?<!(?:^|[\s(–])(?:ഹി|ക്രി|ഡോ|പ്രൊഫ)\.)(?<=[.!?]["”)]?)\s+/).filter(Boolean);

const RULER = /^(?:\d+\. )?(.+?):?\s+ഹി\. (\d+) \/ ക്രി\. (\d+) മുതൽ:? ഹി\. (\d+) \/ ക്രി\. (\d+) വരെ/;

export function buildPlan(file: string) {
  const { paras, notes } = readDocx(file);
  const text = paras.map((p) => clean(plain(p)));
  const raw = (i: number) => plain(paras[i]);
  const isH1 = (p: Para) => p.style === "heading 1", isH2 = (p: Para) => p.style === "heading 2";

  // ── Lines of text → book text format ──
  const line = (i: number): Line | null => {
    const p = paras[i], t = plain(p);
    if (!t) return null;
    const centred = p.align === "center", bold = p.runs.some((r) => r.bold && r.text.trim());
    if (centred && /^(\d{1,3}|\*+)$/.test(t)) return { kind: "part", text: `--- ${t.startsWith("*") ? "***" : t}` };
    if (centred && i === 126) return { kind: "box", text: `### ${t}` };
    if (centred && p.size > 0 && p.size <= 20 && !bold) return { kind: "box", text: `| ${inline(p)}` };
    if (centred) return { kind: "verse", text: `> ${inline(p, false)}` };
    return { kind: "p", text: inline(p) };
  };
  const lines = (from: number, to: number) => { const o: Line[] = []; for (let i = from; i < to; i++) { const l = line(i); if (l) o.push(l); } return joinLines(o); };
  const firstPara = (at: number) => { for (let i = at + 1; i < paras.length && !isH1(paras[i]) && !isH2(paras[i]); i++) if (text[i] && paras[i].align !== "center") return text[i]; throw new Error(`No text after paragraph ${at}`); };
  const cite = (body: string) => [...new Set([...body.matchAll(/\[\^(\d+)\]/g)].map((m) => +m[1]))].map((n) => ({ number: n, text: need(notes.get(n), `Footnote ${n} is missing`) }));

  // ── Front matter ──
  const introAt = need(text.findIndex((t) => t === "തുടക്കം"), "intro"), contentsAt = text.indexOf("ഉള്ളടക്കം");
  if (introAt < 0 || contentsAt < 0) throw new Error("Contents list or introduction not found");
  const h1 = paras.flatMap((p, i) => (i > introAt && isH1(p) && text[i] ? [i] : []));
  if (h1.length !== CHAPTERS.length) throw new Error(`Expected ${CHAPTERS.length} chapters, found ${h1.length}`);
  const contents = text.slice(contentsAt + 2, introAt).filter((t) => t && !/^\*+$/.test(t)); // name, summary, name, summary … (after ആമുഖം)
  if (contents.length !== h1.length * 2) throw new Error(`Contents list has ${contents.length} lines, expected ${h1.length * 2}`);
  let auto = 0;
  const introLines: Line[] = [{ kind: "p", text: `**${text[introAt]}**` }];
  for (let i = introAt + 1; i < h1[0]; i++) {
    if (!text[i]) { if (i === 65) introLines.push({ kind: "part", text: "---" }); continue; }
    // The list of the author's other works is numbered by Word itself, so the numbers are not part of the text.
    const numbered = i >= 70 && i <= 73;
    introLines.push({ kind: "p", text: (numbered ? `${++auto}. ` : "") + inline(paras[i]) });
  }
  const book = { slug: BOOK_SLUG, titleMl: text[0], authorMl: "സർവത് സൗലത്", periodNameMl: text[3], years: tuple([null, null, 610, 1492]) };
  if (!text[58].includes(book.authorMl)) throw new Error("Author not found in the introduction");

  // ── Rulers, dynasties ──
  const people = new Map<string, PersonPlan>();
  const reigns = new Map<string, Years>();
  const dynasties = new Map<string, { slug: string; nameMl: string; nameEn: string; at: number; ats: number[]; years: Years; rulers: string[]; era: string }>();
  const stripYears = (s: string) => s.replace(/\s*\((?:ഹി|ക്രി)\. [^()]*\)\s*$/, "").trim();
  for (const l of RULERS) {
    const names = l.names.split("|"), rows: { ml: string; y: Years; at: number }[] = [];
    for (let i = l.at + 1; !isH2(paras[i]) && !isH1(paras[i]); i++) {
      const m = text[i].match(RULER);
      if (m && (/^\d+\. /.test(text[i]) || l.at === 765) && !/വിജയം|യുദ്ധം/.test(m[1])) rows.push({ ml: m[1].replace(/:$/, "").trim(), y: tuple([+m[2], +m[4], +m[3], +m[5]]), at: i });
    }
    if (rows.length !== names.length) throw new Error(`List at ${l.at}: ${rows.length} rulers in the file, ${names.length} in the map`);
    const title = stripYears(text[l.at]);
    if (l.dynasty && !dynasties.has(l.dynasty)) dynasties.set(l.dynasty, { slug: l.dynasty, nameMl: title, nameEn: need(l.en, l.dynasty), at: l.at, ats: [], years: need(yearsIn(text[l.at]), `Years of ${title}`), rulers: [], era: "" });
    const d = l.dynasty ? dynasties.get(l.dynasty)! : null;
    d?.ats.push(l.at);
    rows.forEach((r, k) => {
      const slug = slugify(names[k]);
      if (d && !d.rulers.includes(slug)) d.rulers.push(slug);
      if (people.has(slug)) return; // same ruler in two lists (Al-Muqtafi)
      reigns.set(slug, r.y);
      const caliph = !l.dynasty || ["umayyad-caliphate", "abbasid-caliphate"].includes(l.dynasty);
      people.set(slug, { ...NO_LIFE, slug, nameEn: names[k], nameMl: r.ml, category: caliph ? "CALIPH" : "RULER", roleMl: d ? d.nameMl : title, bioMl: text[r.at].replace(/^\d+\. /, ""), at: r.at });
    });
  }

  // ── Other people ──
  const inPara = (at: number) => PEOPLE.trim().split("\n").filter((x) => x.startsWith(`${at}|`)).length;
  for (const row of PEOPLE.trim().split("\n")) {
    const [a, words, en, category, extra] = row.split("|");
    const at = +a, heading = words === "heading", src = extra?.startsWith("=") ? +extra.slice(1) : at, slug = slugify(en);
    const nameMl = heading ? stripYears(text[at]) : extra && !extra.startsWith("=") ? extra : words;
    if (!text[at].includes(heading ? nameMl : words)) throw new Error(`"${words}" is not in paragraph ${at}`);
    if (people.has(slug)) throw new Error(`Person ${slug} twice`);
    const hy = heading ? yearsIn(text[at]) : null;
    let life: Life = hy ? { birthHijri: hy.startHijri, birthGreg: hy.startGreg, deathHijri: hy.endHijri, deathGreg: hy.endGreg } : lifeAfter(text[src], heading ? text[src].match(/[^\s(]+(?= ?\((?:മരണം )?(?:ഹി|ക്രി)\. )/)?.[0] ?? nameMl : words);
    if (heading && src !== at) { const first = lifeAfter(text[src], text[src].match(/[^\s(]+(?= ?\((?:മരണം )?(?:ഹി|ക്രി)\. )/)?.[0] ?? "\u0000"); if (first.deathHijri || first.deathGreg) life = first; }
    if (REIGN_ONLY.includes(en)) { const y = hy ?? yearsIn(text[at]); if (y) reigns.set(slug, y); life = { ...NO_LIFE }; }
    if (slug === "muhammad") life = { birthHijri: null, birthGreg: 571, deathHijri: 11, deathGreg: 632 }; // paragraphs 235 and 258
    const body = heading ? firstPara(at) : text[at].replace(/^\d+\.\s*[^:]*::\s*/, "");
    const many = inPara(at) > 1;
    people.set(slug, { ...life, slug, nameEn: en, nameMl, category, roleMl: null, at, bioMl: many ? sentences(body).filter((s) => s.includes(words)).join(" ") || body : body });
  }

  // ── Eras, chapters, sub-headings ──
  const eraOf = (n: number) => need(ERAS.find((e) => e.chapters.includes(n)), `Era of chapter ${n}`);
  const articles: { slug: string; en: string; ml: string; chapter: number; at: number; end: number; body: string; people: string[]; events: string[] }[] = [];
  const places: { slug: string; nameEn: string; nameMl: string; descriptionMl: string; at: number }[] = [];
  const headEvents = new Map(EVENTS.trim().split("\n").filter((r) => r.split("|")[1].startsWith("heading")).map((r) => [+r.split("|")[0], r]));
  const chapters: ChapterPlan[] = h1.map((at, c) => {
    const end = h1[c + 1] ?? paras.length, map = SUBHEADINGS[c].split("\n"), subAt: number[] = [];
    for (let i = at + 1; i < end; i++) if (isH2(paras[i]) && text[i]) subAt.push(i);
    if (subAt.length !== map.length) throw new Error(`Chapter ${c + 1}: ${subAt.length} sub-headings in the file, ${map.length} in the map`);
    const subs = subAt.map((s, k): SubPlan => {
      const [, kind, rest] = need(map[k].match(/^([AEPLDCR]) (.+)$/), map[k]);
      const [en, who] = rest.split(" @");
      const sEnd = subAt[k + 1] ?? end, body = lines(s + 1, sEnd);
      let years = yearsIn(text[s]) ?? { ...NO_YEARS }, article: string | null = null, headingEn = en;
      if (kind === "P") {
        const p = need(people.get(en), `Person ${en} (sub-heading at ${s})`);
        headingEn = p.nameEn;
        const life = { startHijri: p.birthHijri, endHijri: p.deathHijri, startGreg: p.birthGreg, endGreg: p.deathGreg }, known = reigns.get(en) ?? life;
        if (Object.values(years).every((v) => v == null)) years = known;
        // The heading gives only Hijri years: add the Gregorian ones where the file states both for the same years.
        else if (years.startGreg == null && known.startHijri === years.startHijri && known.endHijri === years.endHijri) years = { ...known };
        if (p.at !== s) p.bioMl = firstPara(s); // a ruler with a section of their own
      } else if (kind === "A") {
        article = slugify(en);
        articles.push({ slug: article, en, ml: text[s], chapter: c + 1, at: s, end: sEnd, body, people: who ? who.split(",") : [], events: ARTICLE_EVENTS[article] ?? [] });
      } else if (kind === "L") places.push({ slug: slugify(en), nameEn: en, nameMl: text[s], descriptionMl: firstPara(s), at: s });
      else if (kind === "D" && !RULERS.some((r) => r.at === s)) throw new Error(`No ruler list for ${s}`);
      else if (kind === "E" && !headEvents.has(s)) throw new Error(`No event for the sub-heading at ${s}`);
      return { at: s, end: sEnd, kind, headingMl: raw(s), headingEn, body, years, article };
    });
    const description = lines(at + 1, subAt[0] ?? end);
    const era = eraOf(c + 1);
    return { number: c + 1, at, end, nameMl: text[at], nameEn: CHAPTERS[c].en, summary: contents[c * 2 + 1], description, years: tuple(CHAPTERS[c].years), era: era.slug, topic: slugify(CHAPTERS[c].en), subs, footnotes: cite([description, ...subs.map((s) => s.body)].join("\n")) };
  });
  const chapterAt = (i: number) => need(chapters.find((c) => i > c.at && i < c.end), `Chapter of paragraph ${i}`);
  for (const r of CITIES.trim().split("\n")) { const [a, en] = r.split("|"); const [name, ...rest] = text[+a].split("::"); places.push({ slug: slugify(en), nameEn: en, nameMl: need(rest.length ? name.trim() : null, `City at ${a}`), descriptionMl: rest.join("::").trim(), at: +a }); }
  places.sort((x, y) => x.at - y.at);
  for (const d of dynasties.values()) d.era = chapterAt(d.at).era;

  // ── Events ──
  const events = EVENTS.trim().split("\n").map((r): EventPlan => {
    const [a, wordsAs, en, type, hs, gs, who] = r.split("|");
    const at = +a, [words, asName] = wordsAs.split("="), t = text[at];
    let nameMl = asName ?? words, descriptionMl: string;
    const [yh, mh, dh] = hs.split("/").map((x) => num(x)), [yg, mg, dg] = gs.split("/").map((x) => num(x));
    if (words === "heading") { nameMl = asName ?? stripYears(t); descriptionMl = firstPara(at); }
    else if (words === "line") { nameMl = need(t.match(/^(.+?): ഹി\. \d/)?.[1], `Dated line at ${at}`); descriptionMl = t; }
    else if (words === "after") { nameMl = need(t.match(/^ഹി\. \d+ \/ ക്രി\. \d+: (.+?)\.?$/)?.[1], `Dated line at ${at}`); descriptionMl = t; }
    else { if (!t.includes(words)) throw new Error(`"${words}" is not in paragraph ${at}`); descriptionMl = sentences(t).find((s) => s.includes(words)) ?? t; }
    // Both years must stand together in the same line of the file (for a section heading, in any one line: the dates of
    // several sections are given in the lists at the end of their chapter).
    const c = chapterAt(at), has = (x: string) => [[yh, "ഹി"], [yg, "ക്രി"]].every(([y, tag]) => y == null || new RegExp(`${tag}\\. ${y}(?!\\d)`).test(x));
    if (!(words === "heading" ? text : [t]).some(has)) throw new Error(`${en}: ഹി. ${yh} / ക്രി. ${yg} is not in the file`);
    return { slug: slugify(en), nameEn: en, nameMl, type, at, era: c.era, descriptionMl, people: who ? who.split(",") : [], yearHijri: yh, hijriMonth: mh ?? null, hijriDay: dh ?? null, yearGreg: yg, gregMonth: mg ?? null, gregDay: dg ?? null };
  });
  for (const c of chapters) for (const s of c.subs) if (s.kind === "E") { const e = events.find((x) => x.at === s.at)!; s.years = tuple([e.yearHijri, null, e.yearGreg, null]); }

  // ── Links ──
  for (const a of articles) {
    a.people = [...new Set([...a.people, ...[...people.values()].filter((p) => p.at > a.at && p.at < a.end).map((p) => p.slug)])];
    a.events = [...new Set([...a.events, ...events.filter((e) => e.at > a.at && e.at < a.end).map((e) => e.slug)])];
  }
  const eventSlugs = new Set(events.map((e) => e.slug));
  for (const x of [...articles, ...events]) for (const p of x.people) if (!people.has(p)) throw new Error(`${x.slug}: unknown person ${p}`);
  for (const a of articles) for (const e of a.events) if (!eventSlugs.has(e)) throw new Error(`${a.slug}: unknown event ${e}`);
  for (const [kind, list] of Object.entries({ articles, events, places, people: [...people.values()], chapters: chapters.map((c) => ({ slug: c.topic })) })) {
    const seen = new Set<string>();
    for (const x of list) { if (seen.has(x.slug)) throw new Error(`Duplicate ${kind} slug: ${x.slug}`); seen.add(x.slug); }
  }
  const eras = ERAS.map((e, i) => ({ slug: e.slug, nameEn: e.en, nameMl: e.ml ?? text[h1[e.mlChapter! - 1]], introMl: chapters[e.chapters[0] - 1].summary, years: tuple(e.years), sortOrder: i + 1 }));
  for (const e of eras) if (!text.some((t) => t.includes(e.nameMl))) throw new Error(`Era name ${e.nameMl} is not in the file`);
  const introBody = joinLines(introLines);
  const cited = new Set([...cite(introBody), ...chapters.flatMap((c) => c.footnotes)].map((f) => f.number));
  for (const n of notes.keys()) if (!cited.has(n)) throw new Error(`Footnote ${n} is never used`);
  return { book, intro: { titleMl: text[contentsAt + 1], body: introBody }, eras, chapters, articles, people: [...people.values()], events, places, dynasties: [...dynasties.values()], sourceText: paras.map((p) => plain(p)), notes, introAt };
}
export type Plan = ReturnType<typeof buildPlan>;
