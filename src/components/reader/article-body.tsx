"use client";
import Link from "next/link";
import type { Block, L10n } from "@/lib/content/types";
import { tr } from "@/lib/content/types";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import type { GlossaryMap } from "./glossary-text";
import { LoadOnRequest } from "@/components/site/data-saver";
import { InlineText } from "./inline-text";
import { youtubeEmbedUrl, youtubeId } from "@/lib/blocks";

export type EntityMap = Record<string, { name: L10n; href: string }>;
const KIND_LABEL = { person: { ml: "വ്യക്തി", en: "Person" }, event: { ml: "സംഭവം", en: "Event" }, place: { ml: "സ്ഥലം", en: "Place" } } as const;
const isFootnote = (id: string) => /^fn-\d+$/.test(id);
export const headingId = (id: string) => `h-${id}`;

/** Renders the article's block list in the chosen language (FR-13). Server data is passed in as plain props. */
export function ArticleBody({ blocks, lang, uiLocale, glossary, entities }: { blocks: Block[]; lang: Locale; uiLocale: Locale; glossary: GlossaryMap; entities: EntityMap }) {
  const s = S[uiLocale].reader;
  const I = (text: string) => <InlineText text={text} lang={lang} uiLocale={uiLocale} />;
  return (
    <div data-hl-root className="flex flex-col gap-5">
      {blocks.map((b, i) => {
        switch (b.type) {
          case "heading":
            return b.level === 2 ? (
              <h2 key={b.id} data-block-id={b.id} id={headingId(b.id)} className="mt-6 scroll-mt-24 font-head text-[color:var(--heading)] text-[1.45em] font-bold leading-snug">{tr(b.text, lang)}</h2>
            ) : (
              <h3 key={b.id} data-block-id={b.id} id={headingId(b.id)} className="mt-3 scroll-mt-24 font-head text-[color:var(--heading)] text-[1.2em] font-bold leading-snug">{tr(b.text, lang)}</h3>
            );
          case "paragraph":
            return (
              // Footnotes (ids fn-1, fn-2, … from the book import) hang from their number, smaller than the text.
              <p key={b.id} data-block-id={b.id} className={isFootnote(b.id) ? "-mt-2 ps-8 -indent-8 text-[0.86em]" : undefined}>
                <InlineText text={tr(b.text, lang)} lang={lang} glossary={glossary} uiLocale={uiLocale} />
              </p>
            );
          case "quran":
            return (
              <figure key={b.id} data-block-id={b.id} className="rounded-2xl border border-[color:var(--line)] border-s-4 border-s-[color:var(--accent)] bg-[color:var(--card)] p-5">
                <p lang="ar" dir="rtl" className="arabic">{b.arabic}</p>
                <blockquote className="mt-2 text-[0.95em]">{I(tr(b.translation, lang))}</blockquote>
                <figcaption className="mt-2 text-sm font-bold text-[color:var(--muted)]">{s.quran} {b.ref}</figcaption>
              </figure>
            );
          case "hadith":
            return (
              <figure key={b.id} data-block-id={b.id} className="rounded-2xl border border-[color:var(--line)] border-s-4 border-s-[color:var(--brand)] bg-[color:var(--card)] p-5">
                {b.arabic && <p lang="ar" dir="rtl" className="arabic">{b.arabic}</p>}
                <blockquote className="mt-2 text-[0.95em]">{I(tr(b.translation, lang))}</blockquote>
                <figcaption className="mt-2 text-sm font-bold text-[color:var(--muted)]">{s.hadith}: {b.ref}</figcaption>
              </figure>
            );
          case "quote":
            return (
              <figure key={b.id} data-block-id={b.id} className={`ms-2 border-s-4 border-[color:var(--accent)] ps-4 italic sm:ms-8 sm:ps-5 ${blocks[i - 1]?.type === "quote" ? "-mt-2" : ""}`}>
                <blockquote>{I(tr(b.text, lang))}</blockquote>
                {b.cite && <figcaption className="mt-1 text-sm not-italic text-[color:var(--muted)]">— {b.cite}</figcaption>}
              </figure>
            );
          case "entity": {
            const e = entities[`${b.kind}:${b.slug}`];
            if (!e) return null;
            return (
              <Link key={b.id} href={e.href} className="flex min-h-11 flex-wrap items-center gap-2 rounded-2xl border border-[color:var(--line)] bg-[color:var(--card)] px-4 py-3 font-semibold hover:shadow-md">
                <span className="rounded-full bg-amber/30 px-2.5 py-0.5 text-xs font-bold">{tr(KIND_LABEL[b.kind], uiLocale)}</span>
                <span className="text-[color:var(--brand)] underline underline-offset-4">{tr(e.name, lang)}</span>
              </Link>
            );
          }
          case "list": {
            const Tag = b.ordered ? "ol" : "ul";
            return (
              <Tag key={b.id} data-block-id={b.id} className={b.ordered ? "list-decimal ps-6" : "list-disc ps-6"}>
                {b.items.map((it, i) => <li key={i} className="py-0.5">{I(tr(it, lang))}</li>)}
              </Tag>
            );
          }
          case "image":
            return <ImageFigure key={b.id} img={b} lang={lang} I={I} uiLocale={uiLocale} />;
          case "gallery":
            return (
              <div key={b.id} className="grid gap-4 sm:grid-cols-2">
                {b.images.map((img, i) => <ImageFigure key={i} img={img} lang={lang} I={I} uiLocale={uiLocale} />)}
              </div>
            );
          case "audio":
          case "video": {
            const yt = b.source === "youtube" ? youtubeId(b.url) : null;
            const cap = tr(b.caption, lang);
            return (
              <figure key={b.id}>
                {yt ? (
                  <LoadOnRequest kind="video" label={cap} locale={uiLocale}><iframe src={youtubeEmbedUrl(yt)} title={cap || "Video"} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen className="aspect-video w-full rounded-2xl border border-[color:var(--line)]" /></LoadOnRequest>
                ) : b.type === "audio" ? (
                  <audio controls preload="none" src={b.url} className="w-full" />
                ) : (
                  <video controls preload="none" src={b.url} className="w-full rounded-2xl" />
                )}
                {cap && <figcaption className="mt-1 text-sm text-[color:var(--muted)]">{I(cap)}</figcaption>}
              </figure>
            );
          }
          case "table":
            return (
              <div key={b.id} className="overflow-x-auto">
                <table className="w-full border-collapse text-[0.95em]">
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((c, i) => {
                          const Cell = b.header && r === 0 ? "th" : "td";
                          return <Cell key={i} scope={Cell === "th" ? "col" : undefined} className="border border-[color:var(--line)] px-3 py-2 text-start align-top">{I(tr(c, lang))}</Cell>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "map":
            return <LinkCard key={b.id} href={`/maps/${b.slug}`} tag={tr({ ml: "ഭൂപടം", en: "Map" }, uiLocale)} label={b.label ? tr(b.label, lang) : b.slug} />;
          case "timeline":
            return <LinkCard key={b.id} href={`/timeline?era=${b.eraSlug}`} tag={tr({ ml: "സമയരേഖ", en: "Timeline" }, uiLocale)} label={b.label ? tr(b.label, lang) : b.eraSlug} />;
          case "reference":
            return <LinkCard key={b.id} href="#sources-h" tag={s.sources} label={b.label ?? ""} />;
        }
      })}
    </div>
  );
}

type Img = { url: string; alt: L10n; caption: L10n; credit?: string };
function ImageFigure({ img, lang, I, uiLocale }: { img: Img; lang: Locale; I: (t: string) => React.ReactNode; uiLocale: Locale }) {
  const cap = tr(img.caption, lang);
  return (
    <figure>
      <LoadOnRequest kind="image" label={tr(img.alt, lang)} locale={uiLocale}>
        {/* eslint-disable-next-line @next/next/no-img-element -- admin-provided media URLs */}
        <img src={img.url} alt={tr(img.alt, lang)} loading="lazy" className="w-full rounded-2xl border border-[color:var(--line)]" />
      </LoadOnRequest>
      {(cap || img.credit) && <figcaption className="mt-1 text-sm text-[color:var(--muted)]">{cap && I(cap)}{img.credit && <span> · {img.credit}</span>}</figcaption>}
    </figure>
  );
}

function LinkCard({ href, tag, label }: { href: string; tag: string; label: string }) {
  return (
    <Link href={href} className="flex min-h-11 flex-wrap items-center gap-2 rounded-2xl border border-[color:var(--line)] bg-[color:var(--card)] px-4 py-3 font-semibold hover:shadow-md">
      <span className="rounded-full bg-amber/30 px-2.5 py-0.5 text-xs font-bold">{tag}</span>
      {label && <span className="text-[color:var(--brand)] underline underline-offset-4">{label}</span>}
    </Link>
  );
}
