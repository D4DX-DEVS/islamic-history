"use client";
import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { DemoBadge } from "@/components/content/demo-badge";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { tr, type Block, type L10n } from "@/lib/content/types";
import { DEFAULT_SETTINGS, FONT_SIZES, LINE_HEIGHTS, fontFamilyFor, loadSettings, saveSettings, type ReaderSettings } from "@/lib/reader-settings";
import { ArticleActions } from "./article-actions";
import { ArticleBody, headingId, type EntityMap } from "./article-body";
import { AudioPlayer } from "./audio-player";
import type { GlossaryMap } from "./glossary-text";
import { ReaderControls } from "./reader-controls";
import { DataSaverProvider } from "@/components/site/data-saver";
import { HighlightsProvider } from "./highlights-layer";
import { NotesPanel } from "./notes-panel";
import { ReadingTracker } from "./reading-tracker";
import { SelectionToolbar } from "./selection-toolbar";

export type ReaderArticle = {
  slug?: string; title: L10n; summary: L10n; keyPoints: L10n[]; body: Block[]; readingMinutes: number; audioUrl?: string; demo?: boolean; kicker: L10n;
};

/** Client wrapper: theme (data-theme), typography, progress bar. Server-rendered end matter comes in as children. */
export function ReaderShell({ locale, article, glossary, entities, children, dataSaver = false }: { locale: Locale; article: ReaderArticle; glossary: GlossaryMap; entities: EntityMap; children?: React.ReactNode; dataSaver?: boolean }) {
  const s = S[locale].reader;
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_SETTINGS);
  const lang = locale; // Malayalam only: the article body follows the site language
  const [showControls, setShowControls] = useState(false);
  const [progress, setProgress] = useState(0);
  const articleRef = useRef<HTMLElement>(null);

  const [loaded, setLoaded] = useState(false); // until then the article shows in the site theme, with no flash of light
  useEffect(() => { setSettings(loadSettings()); setLoaded(true); }, []);
  const update = (p: Partial<ReaderSettings>) => setSettings((cur) => { const n = { ...cur, ...p }; saveSettings(n); return n; });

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
  const typo = {
    fontSize: FONT_SIZES[settings.fontStep], lineHeight: LINE_HEIGHTS[settings.lineStep],
    ...(lang === "ml" ? { fontFamily: fontFamilyFor(settings.mlFont) } : {}),
  };

  return (
    <DataSaverProvider on={dataSaver}>
    <HighlightsProvider slug={article.slug} locale={locale} lang={lang}>
    <div data-theme={loaded ? settings.theme : undefined} className="rounded-[28px] border border-[color:var(--line)] bg-[color:var(--bg)] text-[color:var(--ink)]">
      <div role="progressbar" aria-label={s.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="fixed inset-x-0 top-0 z-40 h-1 bg-transparent">
        <div className="h-full bg-amber transition-[width] duration-100" style={{ width: `${progress}%` }} />
      </div>

      <div className="h-10 rounded-t-[28px] bg-banner sm:h-20" aria-hidden />

      <div className="flex items-center gap-2 border-b border-[color:var(--line)] px-3 py-2 sm:flex-wrap sm:gap-3 sm:px-8 sm:py-3">
        <button type="button" aria-expanded={showControls} aria-controls="reader-controls" onClick={() => setShowControls((v) => !v)}
          className="ms-auto inline-flex min-h-9 min-w-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[color:var(--line)] bg-brown text-amber-soft px-3 text-[13px] font-bold hover:bg-brown-900 sm:min-h-11 sm:gap-2 sm:px-4 sm:text-sm">
          <SlidersHorizontal size={16} aria-hidden className="shrink-0" /> <span lang="en" className="truncate">{S.en.reader.controls}</span>
        </button>
      </div>
      {showControls && <div className="px-4 pt-4 sm:px-8"><ReaderControls id="reader-controls" settings={settings} onChange={update} /></div>}

      <div className="flex flex-col gap-8 px-4 py-8 sm:px-8 lg:flex-row lg:gap-12">
        {headings.length > 0 && (
          <nav aria-label={s.tocNav} className="lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:w-64 lg:shrink-0 lg:self-start lg:overflow-auto">
            <h2 className="mb-2 font-head text-[color:var(--heading)] text-base font-bold">{s.toc}</h2>
            <ol className="flex flex-col text-[15px]">
              {headings.map((h) => (
                <li key={h.id} className={h.level === 3 ? "ps-4" : ""}>
                  <a href={`#${headingId(h.id)}`} className="flex min-h-11 items-center text-[color:var(--brand)] underline-offset-4 hover:underline">{tr(h.text, lang)}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <article ref={articleRef} lang={lang} className="min-w-0 max-w-[720px] flex-1" style={typo}>
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-[color:var(--muted)]">
            <span>{tr(article.kicker, lang)}</span><span aria-hidden>·</span>
            <span>{article.readingMinutes} {s.minutes}</span>
            {article.demo && <DemoBadge />}
          </div>
          <h1 className="my-2 font-head text-[color:var(--heading)] text-[1.9em] font-bold leading-[1.45]">{title}</h1>
          <p className="text-[1.05em] text-[color:var(--muted)]">{tr(article.summary, lang)}</p>
          {article.demo && <p className="mt-3 rounded-xl border border-amber bg-amber/15 px-3 py-2 text-[0.8em]">{s.demoNote}</p>}

          <div className="my-6 flex flex-col gap-4 text-base" style={{ fontFamily: "var(--font-ui), sans-serif", lineHeight: 1.6 }}>
            <AudioPlayer src={article.audioUrl} title={title} locale={locale} />
            <ArticleActions locale={locale} title={title} slug={article.slug} />
          </div>

          {article.keyPoints.length > 0 && (
            <aside aria-labelledby="key-summary" className="mb-8 rounded-2xl border border-[color:var(--line)] border-s-4 border-s-[color:var(--accent)] bg-[color:var(--card)] p-5">
              <h2 id="key-summary" className="font-head text-[color:var(--heading)] text-[1.15em] font-bold">{s.keySummary}</h2>
              <ul className="mt-2 list-disc ps-5">
                {article.keyPoints.slice(0, 5).map((k, i) => <li key={i} className="py-0.5">{tr(k, lang)}</li>)}
              </ul>
            </aside>
          )}

          <ArticleBody blocks={article.body} lang={lang} uiLocale={locale} glossary={glossary} entities={entities} />
        </article>
      </div>

      <div className="border-t border-[color:var(--line)] px-4 py-8 sm:px-8">{children}</div>
      {article.slug && <ReadingTracker slug={article.slug} percent={progress} />}
      <SelectionToolbar />
      <NotesPanel />
    </div>
    </HighlightsProvider>
    </DataSaverProvider>
  );
}
