"use client";
import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { S } from "@/i18n/strings-reader";
import { getLS } from "@/i18n/strings-library";
import type { Locale } from "@/i18n/messages";
import { TILE_ICON, actionTile } from "./action-tile";
import { BookmarkButton } from "./bookmark-button";
import { RateButtons } from "./rate-buttons";
import { ReportDialog } from "./report-dialog";
import { OfflineSaveButton } from "@/components/offline/save-button";
import { getArticleUserState } from "./user-state-actions";
import { AddToList } from "./add-to-list";
import { HighlightActionButtons } from "./selection-toolbar";

/** Row of icon tiles at the end of the article: notes, report and rating first, then share, bookmark, list and offline at the far end. */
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
    <div role="group" aria-label={s.actions} className="flex flex-col gap-4">
      {/* Phones and small tablets: two rows of five. Wider: one row, split into the two groups. */}
      <div className="mx-auto grid grid-cols-5 gap-3 md:mx-0 md:flex md:justify-between">
        <div className="contents md:flex md:gap-3">
          <HighlightActionButtons />
          <ReportDialog locale={locale} articleTitle={title} articleSlug={slug} />
          {slug && <RateButtons locale={locale} slug={slug} initial={state.rating} />}
        </div>
        <div className="contents md:flex md:gap-3">
          <button type="button" onClick={share} title={s.share} className={actionTile}><Share2 size={TILE_ICON} aria-hidden /><span className="sr-only">{s.share}</span></button>
          {slug && <BookmarkButton locale={locale} slug={slug} initial={state.bookmarked} />}
          {slug && <AddToList slug={slug} locale={locale} />}
          {slug && <OfflineSaveButton slug={slug} locale={locale} />}
        </div>
      </div>
      <p className="text-xs text-[color:var(--muted)] max-md:text-center">{getLS(locale).selectHint}</p>
    </div>
  );
}
