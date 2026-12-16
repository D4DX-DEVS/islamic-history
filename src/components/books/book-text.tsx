// Renders book text (src/lib/books/format.ts): paragraphs, verse blocks, numbered part dividers, boxed notes,
// **bold** runs and [^n] footnote references. Server component: plain markup, no client JavaScript.
import { Fragment } from "react";
import { parseBookText, splitInline } from "@/lib/books/format";
import type { Footnote } from "@/lib/books/repo";

/** Tracks which footnote numbers already have an in-text anchor, so ids stay unique when a note is cited twice. */
export type RefTracker = Set<number>;

function Inline({ text, refs, label }: { text: string; refs: RefTracker; label: (n: number) => string }) {
  return (
    <>
      {splitInline(text).map((p, i) => {
        if (p.kind === "text") return <Fragment key={i}>{p.text}</Fragment>;
        if (p.kind === "bold") return <strong key={i} className="font-bold text-brown">{p.text}</strong>;
        const first = !refs.has(p.n);
        refs.add(p.n);
        return (
          <sup key={i} className="ms-0.5 font-ui text-[0.7em] font-bold">
            <a href={`#fn-${p.n}`} id={first ? `fnref-${p.n}` : undefined} aria-label={label(p.n)} className="rounded px-0.5 text-brown-500 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber">{p.n}</a>
          </sup>
        );
      })}
    </>
  );
}

export function BookText({ text, refs, footnoteLabel }: { text: string; refs: RefTracker; footnoteLabel: (n: number) => string }) {
  const blocks = parseBookText(text);
  return (
    <div className="flex flex-col gap-5">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "p":
            return <p key={i}><Inline text={b.text} refs={refs} label={footnoteLabel} /></p>;
          case "verse":
            return (
              <blockquote key={i} className="mx-auto max-w-[560px] border-y border-cream-300 py-3 text-center text-[0.95em] text-brown-600">
                {b.lines.map((l, k) => <p key={k}><Inline text={l} refs={refs} label={footnoteLabel} /></p>)}
              </blockquote>
            );
          case "part":
            return (
              <div key={i} role="separator" aria-label={b.label} className="my-2 flex items-center gap-4 text-brown-500">
                <span className="h-px flex-1 bg-cream-400" aria-hidden />
                <span className="font-head text-xl font-bold">{b.label}</span>
                <span className="h-px flex-1 bg-cream-400" aria-hidden />
              </div>
            );
          case "box":
            return (
              <aside key={i} className="rounded-card border border-cream-300 bg-cream-50 p-5 text-center text-[0.9em]">
                {b.title && <p className="mb-2 font-head text-[1.1em] font-bold text-brown">{b.title}</p>}
                {b.lines.map((l, k) => <p key={k} className="leading-[1.9]"><Inline text={l} refs={refs} label={footnoteLabel} /></p>)}
              </aside>
            );
        }
      })}
    </div>
  );
}

/** `cited` = numbers referenced in the text (footnoteRefs), so back-links never depend on render order. */
export function FootnoteList({ notes, cited, title, back }: { notes: Footnote[]; cited: number[]; title: string; back: string }) {
  if (!notes.length) return null;
  return (
    <section aria-labelledby="footnotes-title" className="mt-10 border-t border-cream-400 pt-6">
      <h2 id="footnotes-title" className="font-head text-xl font-bold text-brown">{title}</h2>
      <ol className="mt-3 space-y-2 text-[15px] leading-[1.9]">
        {notes.map((n) => (
          <li key={n.number} id={`fn-${n.number}`} className="scroll-mt-24 flex gap-2">
            <span className="min-w-6 shrink-0 font-bold text-brown-500">{n.number}.</span>
            <span>
              {n.text}{" "}
              {cited.includes(n.number) && <a href={`#fnref-${n.number}`} aria-label={back} className="font-ui text-brown-500 no-underline hover:underline">↩</a>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
