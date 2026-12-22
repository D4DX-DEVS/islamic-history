"use client";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useBookmark } from "@/components/reader/bookmark-button";
import { S } from "@/i18n/strings-userdata";
import type { Locale } from "@/i18n/messages";
import type { BookmarkTargetKind } from "@/lib/content/user-data";

/** Compact bookmark toggle for person / event / place headers (dark background). */
export function BookmarkToggle({ locale, target, slug, initial }: { locale: Locale; target: Exclude<BookmarkTargetKind, "ARTICLE">; slug: string; initial: boolean }) {
  const s = S[locale];
  const { on, pending, toggle } = useBookmark(locale, target, slug, initial);
  const Icon = on ? BookmarkCheck : Bookmark;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={on}
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-cream-300/60 bg-brown px-4 text-sm font-bold text-amber-soft hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber disabled:opacity-60"
    >
      <Icon size={16} aria-hidden /> {on ? s.bookmarked : s.bookmark}
    </button>
  );
}
