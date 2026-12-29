// Reads a book .docx (Word) and converts it to the book structure used by the CMS:
//   Title / author → Book; "ആമുഖം" (first Heading 1 before any chapter) → Introduction;
//   centred bold "അധ്യായം N" + Heading 1 → Chapter N; text before the first Heading 2 → chapter description;
//   Heading 2 → sub-heading; Word footnotes → footnotes of the chapter / introduction that cites them.
// Paragraph kinds map to the book text format (src/lib/books/format.ts). No dependencies: a tiny ZIP reader + regex XML parsing
// that is enough for Word's document.xml / styles.xml / footnotes.xml.
import fs from "node:fs";
import zlib from "node:zlib";

// ── ZIP (central directory) ────────────────────────────────────────────────────
function unzip(buf: Buffer): Map<string, Buffer> {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("Not a .docx (zip) file");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("Corrupt zip directory");
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nameLen = buf.readUInt16LE(p + 28), extra = buf.readUInt16LE(p + 30), comment = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const data = buf.subarray(start, start + csize);
    out.set(name, method === 0 ? data : method === 8 ? zlib.inflateRawSync(data) : Buffer.alloc(0));
    p += 46 + nameLen + extra + comment;
  }
  return out;
}

const dec = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const isBold = (rPr: string) => /<w:b\/>|<w:b w:val="(1|true|on)"\/>/.test(rPr);

type Run = { text: string; bold: boolean; fn?: number };
export type Para = { style: string; align: string; size: number; runs: Run[] };

function paragraphs(documentXml: string, stylesXml: string): Para[] {
  const names: Record<string, string> = {};
  for (const m of stylesXml.matchAll(/<w:style [^>]*w:styleId="([^"]+)"[^>]*>[\s\S]*?<w:name w:val="([^"]+)"/g)) names[m[1]] = m[2].toLowerCase();
  const body = documentXml.split(/<w:body>/)[1] ?? "";
  const out: Para[] = [];
  for (const pm of body.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)) {
    const px = pm[0];
    const pPr = px.match(/<w:pPr>[\s\S]*?<\/w:pPr>/)?.[0] ?? "";
    const styleId = pPr.match(/<w:pStyle w:val="([^"]+)"/)?.[1];
    const runs: Run[] = [];
    let size = 0;
    for (const rm of px.matchAll(/<w:r[ >][\s\S]*?<\/w:r>/g)) {
      const rx = rm[0];
      const rPr = rx.match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] ?? "";
      const fn = rx.match(/<w:footnoteReference w:id="(\d+)"/);
      if (fn) { runs.push({ text: "", bold: false, fn: Number(fn[1]) }); continue; }
      const sz = Number(rPr.match(/<w:sz w:val="(\d+)"/)?.[1] ?? 0);
      const text = [...rx.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:tab\/>/g)].map((t) => (t[1] !== undefined ? dec(t[1]) : " ")).join("");
      if (!text) continue;
      size = Math.max(size, sz);
      runs.push({ text, bold: isBold(rPr) });
    }
    out.push({ style: styleId ? (names[styleId] ?? styleId.toLowerCase()) : "", align: pPr.match(/<w:jc w:val="([^"]+)"/)?.[1] ?? "", size, runs });
  }
  return out;
}

/** Text of a paragraph with **bold** runs and [^n] footnote markers. `bold: false` drops bold markers (headings). */
export function inline(p: Para, bold = true): string {
  let s = "";
  let open = false;
  for (const r of p.runs) {
    if (r.fn) { if (open) { s += "**"; open = false; } s += `[^${r.fn}]`; continue; }
    const b = bold && r.bold && r.text.trim() !== "";
    if (b && !open) { const lead = r.text.match(/^\s*/)![0]; s += lead + "**" + r.text.slice(lead.length); open = true; continue; }
    if (!b && open && r.text.trim() !== "") { s = s.replace(/(\s*)$/, "**$1"); open = false; }
    s += r.text;
  }
  if (open) s = s.replace(/(\s*)$/, "**$1");
  return s.replace(/\*\*(\s*)\*\*/g, "$1").replace(/\s+/g, " ").trim();
}
export const plain = (p: Para) => inline(p, false).replace(/\*\*/g, "");

export type ParsedBook = {
  titleMl: string; authorMl: string | null;
  intro: { titleMl: string; body: string; signature: string | null; footnotes: { number: number; text: string }[] } | null;
  chapters: { number: number; nameMl: string; description: string; subheadings: { headingMl: string; body: string }[]; footnotes: { number: number; text: string }[] }[];
  warnings: string[];
};

export type Line = { kind: "p" | "verse" | "box" | "part"; text: string };
export const joinLines = (lines: Line[]) => lines.map((l, i) => (i === 0 ? "" : (l.kind === "verse" && lines[i - 1].kind === "verse") || (l.kind === "box" && lines[i - 1].kind === "box") ? "\n" : "\n\n") + l.text).join("");

/** Every paragraph and footnote of a .docx, in file order. */
export function readDocx(file: string): { paras: Para[]; notes: Map<number, string> } {
  const zip = unzip(fs.readFileSync(file));
  const get = (n: string) => zip.get(n)?.toString("utf8") ?? "";
  const paras = paragraphs(get("word/document.xml"), get("word/styles.xml"));
  const notes = new Map<number, string>();
  for (const m of get("word/footnotes.xml").matchAll(/<w:footnote [^>]*w:id="(-?\d+)"[^>]*>([\s\S]*?)<\/w:footnote>/g)) {
    if (Number(m[1]) < 1) continue; // separators
    notes.set(Number(m[1]), [...m[2].matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((t) => dec(t[1])).join("").replace(/\s+/g, " ").trim());
  }

  return { paras, notes };
}

export function parseBookDocx(file: string): ParsedBook {
  const { paras, notes } = readDocx(file);
  const warnings: string[] = [];
  let titleMl = "", authorMl: string | null = null;
  type Target = { lines: Line[] };
  let intro: (Target & { titleMl: string; signature: string | null }) | null = null;
  const chapters: (Target & { number: number; nameMl: string; subs: (Target & { headingMl: string })[] })[] = [];
  let pendingNumber: number | null = null;
  let target: Target | null = null;

  for (const p of paras) {
    const text = plain(p);
    if (!text) continue;
    const centred = p.align === "center", bold = p.runs.some((r) => r.bold && r.text.trim());
    if (!titleMl && centred && bold && p.size >= 40) { titleMl = text; continue; }
    if (titleMl && !authorMl && !intro && !chapters.length && centred && bold && p.size >= 30) { authorMl = text; continue; }
    const label = centred && bold ? text.match(/^അധ്യായം\s*(\d+)$/) : null;
    if (label) { pendingNumber = Number(label[1]); continue; }
    if (p.style === "heading 1") {
      if (pendingNumber != null) {
        const c = { number: pendingNumber, nameMl: text, lines: [], subs: [] };
        chapters.push(c); target = c; pendingNumber = null;
      } else if (!intro && !chapters.length) { intro = { titleMl: text, signature: null, lines: [] }; target = intro; }
      else { warnings.push(`Heading 1 without a chapter label: "${text}" (kept as a sub-heading)`); const c = chapters.at(-1); if (c) { const s = { headingMl: text, lines: [] }; c.subs.push(s); target = s; } }
      continue;
    }
    if (p.style === "heading 2") {
      const c = chapters.at(-1);
      if (!c) { warnings.push(`Heading 2 before any chapter: "${text}" (kept as bold text)`); target?.lines.push({ kind: "p", text: `**${text}**` }); continue; }
      const s = { headingMl: text, lines: [] }; c.subs.push(s); target = s;
      continue;
    }
    if (!target) { warnings.push(`Text before the introduction skipped: "${text.slice(0, 60)}"`); continue; }
    if (p.align === "right" && bold && intro && target === intro) { intro.signature = text; continue; }
    if (centred && bold && /^\d{1,3}$/.test(text)) { target.lines.push({ kind: "part", text: `--- ${text}` }); continue; }
    if (centred && bold) { target.lines.push({ kind: "box", text: `### ${text}` }); continue; }
    if (centred && p.size > 0 && p.size <= 20) { target.lines.push({ kind: "box", text: `| ${inline(p)}` }); continue; }
    if (centred) { target.lines.push({ kind: "verse", text: `> ${inline(p)}` }); continue; }
    target.lines.push({ kind: "p", text: inline(p) });
  }

  const refsIn = (s: string) => [...s.matchAll(/\[\^(\d+)\]/g)].map((m) => Number(m[1]));
  const take = (body: string) => [...new Set(refsIn(body))].map((n) => { const t = notes.get(n); if (t == null) warnings.push(`Footnote ${n} is cited but missing`); return { number: n, text: t ?? "" }; }).filter((f) => f.text);
  const introBody = intro ? joinLines(intro.lines) : "";
  const parsed: ParsedBook = {
    titleMl, authorMl,
    intro: intro ? { titleMl: intro.titleMl, body: introBody, signature: intro.signature, footnotes: take(introBody) } : null,
    chapters: chapters.map((c) => {
      const description = joinLines(c.lines);
      const subheadings = c.subs.map((s) => ({ headingMl: s.headingMl, body: joinLines(s.lines) }));
      return { number: c.number, nameMl: c.nameMl, description, subheadings, footnotes: take([description, ...subheadings.map((s) => s.body)].join("\n")) };
    }),
    warnings,
  };
  const used = new Set([...(parsed.intro?.footnotes ?? []), ...parsed.chapters.flatMap((c) => c.footnotes)].map((f) => f.number));
  for (const n of notes.keys()) if (!used.has(n)) warnings.push(`Footnote ${n} is never cited`);
  const nums = parsed.chapters.map((c) => c.number);
  if (new Set(nums).size !== nums.length) warnings.push(`Duplicate chapter numbers: ${nums.join(", ")}`);
  return parsed;
}
