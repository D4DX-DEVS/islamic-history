import Link from "next/link";
import { parseInline, type InlineNode } from "@/lib/blocks";
import type { Locale } from "@/i18n/messages";
import { GlossaryText, type GlossaryMap } from "./glossary-text";

/** Renders **bold**, *italic* and [text](url) as React elements. Input is never parsed as HTML. */
export function InlineText({ text, lang, uiLocale, glossary }: { text: string; lang: Locale; uiLocale: Locale; glossary?: GlossaryMap }) {
  const render = (nodes: InlineNode[]): React.ReactNode[] =>
    nodes.map((n, i) => {
      switch (n.t) {
        case "text":
          return glossary && Object.keys(glossary).length ? <GlossaryText key={i} text={n.v} lang={lang} glossary={glossary} uiLocale={uiLocale} /> : <span key={i}>{n.v}</span>;
        case "bold": return <strong key={i}>{render(n.c)}</strong>;
        case "italic": return <em key={i}>{render(n.c)}</em>;
        case "link":
          return n.href.startsWith("/") ? (
            <Link key={i} href={n.href} className="text-[color:var(--brand)] underline underline-offset-4">{render(n.c)}</Link>
          ) : (
            <a key={i} href={n.href} target={n.href.startsWith("#") ? undefined : "_blank"} rel="noopener noreferrer nofollow" className="text-[color:var(--brand)] underline underline-offset-4">{render(n.c)}</a>
          );
      }
    });
  return <>{render(parseInline(text))}</>;
}
