// Turns the text of a book sub-heading into an article body, word for word. Client-safe: no server imports.
import type { Block, L10n } from "@/lib/content/types";
import { footnoteRefs, parseBookText } from "./format";

const NOTE = "fn-"; // ids of the footnote blocks at the end
const t = (ml: string): L10n => ({ ml: ml.replace(/\[\^(\d+)\]/g, "[$1]"), en: "" });

export function articleFromSubheading(body: string, notes: { number: number; text: string }[]): Block[] {
  const out: Block[] = [];
  const id = () => `b${out.length + 1}`;
  for (const b of parseBookText(body)) {
    if (b.type === "p") out.push({ id: id(), type: "paragraph", text: t(b.text) });
    else if (b.type === "verse") for (const l of b.lines) out.push({ id: id(), type: "quote", text: t(l) });
    else if (b.type === "part") { if (b.label) out.push({ id: id(), type: "paragraph", text: t(`**${b.label}**`) }); }
    else {
      if (b.title) out.push({ id: id(), type: "heading", level: 3, text: t(b.title) });
      for (const l of b.lines) out.push({ id: id(), type: "paragraph", text: t(l) });
    }
  }
  const cited = footnoteRefs(body).flatMap((n) => notes.find((x) => x.number === n) ?? []);
  if (cited.length) out.push({ id: `${NOTE}h`, type: "heading", level: 3, text: { ml: "അടിക്കുറിപ്പുകൾ", en: "Footnotes" } });
  for (const n of cited) out.push({ id: `${NOTE}${n.number}`, type: "paragraph", text: { ml: `[${n.number}] ${n.text}`, en: "" } });
  return out;
}

/** True when a stored article body still has exactly the text of `made` (footnotes, block ids and key order are ignored). */
export function sameBody(stored: unknown, made: Block[]): boolean {
  const flat = (v: unknown) => (Array.isArray(v) ? (v as Block[]) : []).filter((b) => !b.id?.startsWith(NOTE))
    .map((b) => ("text" in b ? [b.type, b.text.ml, b.text.en] : [b]));
  return JSON.stringify(flat(stored)) === JSON.stringify(flat(made));
}
