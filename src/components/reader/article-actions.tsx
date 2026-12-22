"use client";
import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { S } from "@/i18n/strings-reader";
import { getLS } from "@/i18n/strings-library";
import type { Locale } from "@/i18n/messages";
import { BookmarkButton } from "./bookmark-button";
import { RateButtons } from "./rate-buttons";
import { ReportDialog } from "./report-dialog";
import { OfflineSaveButton } from "@/components/offline/save-button";
import { getArticleUserState } from "./user-state-actions";
import { AddToList } from "./add-to-list";
import { HighlightActionButtons } from "./selection-toolbar";

const btn = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-brown px-4 text-sm font-bold text-amber-soft";

/** Share, bookmark and rating work (the last two need sign-in). Highlight and notes stay disabled until Step 8 (no fake buttons). */
export function ArticleActions({ locale, title, slug }: { locale: Locale; title: string; slug?: string }) {
  const s = S[locale].reader;
  const [state, setState] = useState<{ bookmarked: boolean; rating: boolean | null }>({ bookmarked: false, rating: null });

  // Per-viewer state is fetched here so the article page itself does not become dynamic.
  useEffect(() => {
    if (!slug) return;
    let live = true;
    getArticleUserState(slug).then((r) => { if (live) setState({ bookmarked: r.bookmarked, rating: r.rating }); }).catch(() => {});
    return () => { live = false; };
  }, [slug]);

  async function share() {
    const url = window.location.href;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return; // user closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(s.linkCopied);
    } catch {
      toast.error(s.copyFailed);
    }
  }

  return (
    <div role="group" aria-label={s.actions} className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className={`${btn} hover:bg-brown-900`}><Share2 size={16} aria-hidden /> {s.share}</button>
        {slug && <BookmarkButton locale={locale} slug={slug} initial={state.bookmarked} />}
        {slug && <AddToList slug={slug} locale={locale} />}
        <HighlightActionButtons />
        {slug && <OfflineSaveButton slug={slug} locale={locale} />}
        <ReportDialog locale={locale} articleTitle={title} articleSlug={slug} />
      </div>
      {slug && <RateButtons locale={locale} slug={slug} initial={state.rating} />}
      <p className="text-xs text-[color:var(--muted)]">{getLS(locale).selectHint}</p>
    </div>
  );
}
