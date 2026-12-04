// Splits plain text into plain / glossary-term segments (FR-16). Malayalam has no word boundaries, so this is substring based.
export type TermDef = { slug: string; text: string };
export type Segment = { kind: "text"; text: string } | { kind: "term"; text: string; slug: string };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function splitByTerms(text: string, terms: TermDef[]): Segment[] {
  const list = terms.filter((t) => t.text.trim().length > 0).sort((a, b) => b.text.length - a.text.length);
  if (!text || list.length === 0) return [{ kind: "text", text }];
  const re = new RegExp(`(${list.map((t) => esc(t.text)).join("|")})`, "giu");
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ kind: "text", text: text.slice(last, i) });
    const hit = list.find((t) => t.text.toLowerCase() === m[0].toLowerCase());
    out.push(hit ? { kind: "term", text: m[0], slug: hit.slug } : { kind: "text", text: m[0] });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  return out;
}
