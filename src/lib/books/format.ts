// Book text format: the plain-text body stored for a book's introduction, chapter descriptions and sub-headings.
// It mirrors the elements found in the source book (Millat-e-Islamiyah) so editors can manage them in a textarea:
//   blank line        → new paragraph (consecutive lines join into one paragraph)
//   > text            → verse / quotation line (consecutive lines form one centred block)
//   --- 2             → numbered part divider ("2")
//   ### Title         → boxed note title; following "| line" lines are the box lines
//   | line            → boxed note line
//   **bold**          → bold run inside a paragraph
//   [^12]             → reference to footnote 12 of the same chapter / introduction
// Client-safe: no server imports.

export type BookBlock =
  | { type: "p"; text: string }
  | { type: "verse"; lines: string[] }
  | { type: "part"; label: string }
  | { type: "box"; title?: string; lines: string[] };

export function parseBookText(src: string | null | undefined): BookBlock[] {
  const out: BookBlock[] = [];
  let para: string[] = [];
  const flush = () => { if (para.length) { out.push({ type: "p", text: para.join(" ") }); para = []; } };
  const last = () => out[out.length - 1];
  for (const raw of (src ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^---\s*(.*)$/))) { flush(); out.push({ type: "part", label: m[1].trim() }); continue; }
    if ((m = line.match(/^>\s?(.*)$/))) {
      flush();
      const l = last();
      if (l?.type === "verse") l.lines.push(m[1]); else out.push({ type: "verse", lines: [m[1]] });
      continue;
    }
    if ((m = line.match(/^###\s*(.*)$/))) { flush(); out.push({ type: "box", title: m[1], lines: [] }); continue; }
    if ((m = line.match(/^\|\s?(.*)$/))) {
      flush();
      const l = last();
      if (l?.type === "box") l.lines.push(m[1]); else out.push({ type: "box", lines: [m[1]] });
      continue;
    }
    para.push(line);
  }
  flush();
  return out;
}

export type InlinePart = { kind: "text"; text: string } | { kind: "bold"; text: string } | { kind: "fn"; n: number };

/** Splits a line into text, **bold** runs and [^n] footnote references. */
export function splitInline(text: string): InlinePart[] {
  const parts: InlinePart[] = [];
  const re = /\*\*(.+?)\*\*|\[\^(\d+)\]/g;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index! > at) parts.push({ kind: "text", text: text.slice(at, m.index) });
    parts.push(m[2] ? { kind: "fn", n: Number(m[2]) } : { kind: "bold", text: m[1] });
    at = m.index! + m[0].length;
  }
  if (at < text.length) parts.push({ kind: "text", text: text.slice(at) });
  return parts;
}

/** Footnote numbers referenced in a text, in order of first appearance. */
export function footnoteRefs(...texts: (string | null | undefined)[]): number[] {
  const seen = new Set<number>();
  for (const t of texts) for (const m of (t ?? "").matchAll(/\[\^(\d+)\]/g)) seen.add(Number(m[1]));
  return [...seen];
}

/** Plain text (markers removed) for search, previews and reading-time estimates. */
export const plainText = (text: string | null | undefined) => (text ?? "").replace(/\[\^\d+\]/g, "").replace(/\*\*/g, "").replace(/^(---|>|###|\|)\s?/gm, "");

export const readingMinutes = (...texts: (string | null | undefined)[]) =>
  Math.max(1, Math.round(texts.map(plainText).join(" ").split(/\s+/).filter(Boolean).length / 160));
