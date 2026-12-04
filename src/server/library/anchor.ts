// Pure helpers for re-anchoring a stored highlight (blockId + offsets + text) to the block's current plain text. No DOM, no DB.

export type Anchor = { text: string; startOffset: number | null; endOffset: number | null };
export type Resolved = { start: number; end: number; via: "offsets" | "search" };

/** Exact offsets first; otherwise the occurrence of `text` closest to the old start; otherwise null ("passage changed"). */
export function resolveAnchor(blockText: string, a: Anchor): Resolved | null {
  const { text } = a;
  if (!text) return null;
  const s = a.startOffset, e = a.endOffset;
  if (s != null && e != null && e > s && e <= blockText.length && blockText.slice(s, e) === text) return { start: s, end: e, via: "offsets" };
  let best = -1;
  let from = 0;
  for (;;) {
    const i = blockText.indexOf(text, from);
    if (i < 0) break;
    if (best < 0 || Math.abs(i - (s ?? 0)) < Math.abs(best - (s ?? 0))) best = i;
    from = i + 1;
  }
  return best < 0 ? null : { start: best, end: best + text.length, via: "search" };
}

export type Segment = { node: number; from: number; to: number };

/** Maps [start,end) in the concatenation of `lengths` (text-node lengths) to per-node segments. */
export function segmentsFor(lengths: number[], start: number, end: number): Segment[] {
  const out: Segment[] = [];
  let pos = 0;
  for (let i = 0; i < lengths.length; i++) {
    const nodeStart = pos, nodeEnd = pos + lengths[i];
    pos = nodeEnd;
    const from = Math.max(start, nodeStart), to = Math.min(end, nodeEnd);
    if (to > from) out.push({ node: i, from: from - nodeStart, to: to - nodeStart });
    if (nodeEnd >= end) break;
  }
  return out;
}

/** Short excerpt for lists and the share card. */
export function excerpt(text: string, max = 160): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}
