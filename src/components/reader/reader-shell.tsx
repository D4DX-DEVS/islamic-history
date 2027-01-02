"use client";
import { useEffect, useRef, useState } from "react";
import { DemoBadge } from "@/components/content/demo-badge";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { tr, type Block, type ImageRef, type L10n } from "@/lib/content/types";
import { DEFAULT_SETTINGS, FONT_SIZES, LINE_HEIGHTS, fontFamilyFor, loadSettings, type ReaderSettings } from "@/lib/reader-settings";
import { ArticleActions } from "./article-actions";
import { ArticleBody, headingId, type EntityMap } from "./article-body";
import { AudioPlayer } from "./audio-player";
import type { GlossaryMap } from "./glossary-text";
import { DataSaverProvider } from "@/components/site/data-saver";
import { Picture } from "@/components/site/picture";
import { HighlightsProvider } from "./highlights-layer";
import { NotesPanel } from "./notes-panel";
import { ReadingTracker } from "./reading-tracker";
import { SelectionToolbar } from "./selection-toolbar";

const card = "rounded-[28px] border border-[color:var(--line)] bg-[color:var(--bg)]";

export type ReaderArticle = {
  slug?: string; title: L10n; summary: L10n; keyPoints: L10n[]; body: Block[]; readingMinutes: number; audioUrl?: string; demo?: boolean; cover?: ImageRef;
  /** Era and topic. Left out on the public page, where the breadcrumb above the article shows them. */ kicker?: L10n;
};

/** Client wrapper: theme (data-theme), typography, progress bar. Server-rendered end matter comes in as children.
 *  Wide screens: a narrow contents card beside the article card. Below lg the contents card sits above the article, and only
 *  when the article has sub-headings. */
export function ReaderShell({ locale, article, glossary, entities, children, dataSaver = false }: { locale: Locale; article: ReaderArticle; glossary: GlossaryMap; entities: EntityMap; children?: React.ReactNode; dataSaver?: boolean }) {
  const s = S[locale].reader;
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_SETTINGS);
  const lang = locale; // Malayalam only: the article body follows the site language
  const [progress, setProgress] = useState(0);
  const articleRef = useRef<HTMLElement>(null);

  const [loaded, setLoaded] = useState(false); // until then the article shows in the site theme, with no flash of light
  useEffect(() => { setSettings(loadSettings()); setLoaded(true); }, []);

  useEffect(() => {
    let raf = 0;
    const calc = () => {
      const el = articleRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setProgress(total <= 0 ? (r.top < 0 ? 100 : 0) : Math.min(100, Math.max(0, Math.round((-r.top / total) * 100))));
    };
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(calc); };
    calc();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);

  const headings = article.body.filter((b): b is Extract<Block, { type: "heading" }> => b.type === "heading");
  const title = tr(article.title, lang);
  const summary = tr(article.summary, lang);
  // A real recording plays from the top of the article; the "no narration yet" note waits at the end.
  const player = <AudioPlayer src={article.audioUrl} title={title} locale={locale} />;
  const ui = { fontFamily: "var(--font-ui), sans-serif", lineHeight: 1.6 };
  const typo = {
    fontSize: FONT_SIZES[settings.fontStep], lineHeight: LINE_HEIGHTS[settings.lineStep],
    ...(lang === "ml" ? { fontFamily: fontFamilyFor(settings.mlFont) } : {}),
  };

  return (
    <DataSaverProvider on={dataSaver}>
    <HighlightsProvider slug={article.slug} locale={locale} lang={lang}>
    <div data-theme={loaded ? settings.theme : undefined} className="flex flex-col gap-4 text-[color:var(--ink)] lg:flex-row">
      <div role="progressbar" aria-label={s.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="fixed inset-x-0 top-0 z-40 h-1 bg-transparent">
        <div className="h-full bg-amber transition-[width] duration-100" style={{ width: `${progress}%` }} />
      </div>

      <div className={`${card} p-3 lg:block lg:w-[200px] lg:shrink-0 ${headings.length > 0 ? "" : "hidden"}`}>
        <nav aria-label={s.tocNav}>
          <h2 className="mb-2 px-1 font-head text-[color:var(--heading)] text-base font-bold">{s.toc}</h2>
          <ol className="flex flex-col gap-1 text-[15px]">
            <li className="hidden lg:block">
              <a href="#article-top" aria-current="page" className="flex min-h-11 items-center rounded-xl bg-brown px-3 py-2 text-sm font-bold leading-relaxed text-amber-soft [overflow-wrap:anywhere] hover:bg-brown-900">{title}</a>
            </li>
            {headings.map((h) => (
              <li key={h.id}>
                <a href={`#${headingId(h.id)}`} className={`flex min-h-11 items-center rounded-xl py-1 pe-2 text-[color:var(--brand)] underline-offset-4 hover:underline ${h.level === 3 ? "ps-5" : "ps-3"}`}>{tr(h.text, lang)}</a>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div id="article-top" className={`${card} min-w-0 flex-1 scroll-mt-4`}>
        <div className="h-8 rounded-t-[27px] bg-banner sm:h-14" aria-hidden />

        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 border-b border-[color:var(--line)] px-4 py-2.5 text-[13px] font-semibold text-[color:var(--muted)] sm:px-8 lg:px-10">
          {article.kicker && <span className="me-auto">{tr(article.kicker, lang)}</span>}
          {article.demo && <DemoBadge />}
          <span>{article.readingMinutes} {s.minutes}</span>
        </div>

        <article ref={articleRef} lang={lang} className="px-4 pb-6 pt-6 sm:px-8 sm:pb-8 sm:pt-9 lg:px-10" style={typo}>
          <h1 className="font-head text-[color:var(--heading)] text-[1.9em] font-bold leading-[1.45] max-sm:text-[1.55em]">{title}</h1>
          {summary && <p className="mt-2 text-[1.05em] text-[color:var(--muted)]">{summary}</p>}
          {article.demo && <p className="mt-3 rounded-xl border border-amber bg-amber/15 px-3 py-2 text-[0.8em]">{s.demoNote}</p>}
          {article.cover && <div className="mt-6" style={ui}><Picture eager img={article.cover} locale={lang} /></div>}
          {article.audioUrl && <div className="mt-6 text-base" style={ui}>{player}</div>}

          {article.keyPoints.length > 0 && (
            <aside aria-labelledby="key-summary" className="mt-6 rounded-2xl border border-[color:var(--line)] border-s-4 border-s-[color:var(--accent)] bg-[color:var(--card)] p-5">
              <h2 id="key-summary" className="font-head text-[color:var(--heading)] text-[1.15em] font-bold">{s.keySummary}</h2>
              <ul className="mt-2 list-disc ps-5">
                {article.keyPoints.slice(0, 5).map((k, i) => <li key={i} className="py-0.5">{tr(k, lang)}</li>)}
              </ul>
            </aside>
          )}

          <div className="mt-6">
            <ArticleBody blocks={article.body} lang={lang} uiLocale={locale} glossary={glossary} entities={entities} />
          </div>

          <div className="mt-9 flex flex-col gap-5 border-t border-[color:var(--line)] pt-6 text-base" style={ui}>
            {!article.audioUrl && player}
            <ArticleActions locale={locale} title={title} slug={article.slug} />
          </div>
        </article>

        <div className="flex flex-col gap-7 border-t border-[color:var(--line)] px-4 py-7 sm:px-8 lg:px-10 [&>section]:mt-0">{children}</div>
      </div>
      {article.slug && <ReadingTracker slug={article.slug} percent={progress} />}
      <SelectionToolbar />
      <NotesPanel />
    </div>
    </HighlightsProvider>
    </DataSaverProvider>
  );
}
