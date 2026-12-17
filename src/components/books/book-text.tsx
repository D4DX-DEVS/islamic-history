// Renders book text (src/lib/books/format.ts): paragraphs, verse blocks, numbered part dividers, boxed notes,
// **bold** runs and [^n] footnote references. Server component; only the footnote numbers (FootnoteRef) run on the client.
import { Fragment } from "react";
import { parseBookText, splitInline } from "@/lib/books/format";
import { FootnoteRef } from "./footnote-ref";

/** Footnote number → text, for the chapter or introduction being shown. */
export type NoteMap = Record<number, string>;

function Inline({ text, notes, label }: { text: string; notes: NoteMap; label: (n: number) => string }) {
  return (
    <>
      {splitInline(text).map((p, i) => {
        if (p.kind === "text") return <Fragment key={i}>{p.text}</Fragment>;
        if (p.kind === "bold") return <strong key={i} className="font-bold text-brown">{p.text}</strong>;
        return <FootnoteRef key={i} n={p.n} text={notes[p.n]} label={label(p.n)} />;
      })}
    </>
  );
}

export function BookText({ text, notes, footnoteLabel }: { text: string; notes: NoteMap; footnoteLabel: (n: number) => string }) {
  const blocks = parseBookText(text);
  return (
    <div className="flex flex-col gap-5">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "p":
            return <p key={i}><Inline text={b.text} notes={notes} label={footnoteLabel} /></p>;
          case "verse":
            return (
              <blockquote key={i} className="mx-auto max-w-[560px] border-y border-cream-300 py-3 text-center text-[0.95em] text-brown-600">
                {b.lines.map((l, k) => <p key={k}><Inline text={l} notes={notes} label={footnoteLabel} /></p>)}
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
                {b.lines.map((l, k) => <p key={k} className="leading-[1.9]"><Inline text={l} notes={notes} label={footnoteLabel} /></p>)}
              </aside>
            );
        }
      })}
    </div>
  );
}

