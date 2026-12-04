"use client";
import Link from "next/link";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { tr, type L10n } from "@/lib/content/types";
import { splitByTerms } from "./glossary-split";

export type GlossaryMap = Record<string, { term: L10n; short: L10n }>;

/** Plain text with the article's glossary terms turned into accessible buttons that open a short-definition dialog (FR-16). */
export function GlossaryText({ text, lang, glossary, uiLocale }: { text: string; lang: Locale; glossary: GlossaryMap; uiLocale: Locale }) {
  const s = S[uiLocale].reader;
  const defs = Object.entries(glossary).map(([slug, g]) => ({ slug, text: tr(g.term, lang) }));
  const segs = splitByTerms(text, defs);
  return (
    <>
      {segs.map((seg, i) => {
        if (seg.kind === "text") return <span key={i}>{seg.text}</span>;
        const g = glossary[seg.slug];
        return (
          <Dialog key={i}>
            <DialogTrigger
              className="inline cursor-pointer rounded-sm border-b-2 border-dotted border-[color:var(--accent)] bg-amber/15 px-0.5 font-semibold text-inherit focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
              title={s.glossaryOpen}
            >
              {seg.text}
            </DialogTrigger>
            <DialogContent closeLabel={uiLocale === "ml" ? "അടയ്ക്കുക" : "Close"}>
              <span className="text-xs font-bold uppercase tracking-wide text-brown-500">{s.glossary}</span>
              <DialogTitle className="mt-1">{tr(g.term, lang)}</DialogTitle>
              <DialogDescription className="mt-3 text-base leading-[1.8] text-ink">{tr(g.short, lang)}</DialogDescription>
              <Link href={`/glossary#${seg.slug}`} className="mt-4 inline-flex min-h-11 items-center font-bold text-brown-500 underline underline-offset-4">
                {s.glossaryMore} →
              </Link>
            </DialogContent>
          </Dialog>
        );
      })}
    </>
  );
}
