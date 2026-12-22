"use client";
import { useEffect, useState, useTransition } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { toggleBookmark } from "@/server/actions/account";
import { S } from "@/i18n/strings-userdata";
import type { Locale } from "@/i18n/messages";
import type { BookmarkTargetKind } from "@/lib/content/user-data";
import { S as O } from "@/i18n/strings-offline";
import { guestHas, guestToggle } from "@/lib/offline/guest-library";
import { queueOp } from "@/lib/offline/sync-client";

const SIGNED_KEY = "ih-signed-in";
const knownSignedIn = () => { try { return window.localStorage.getItem(SIGNED_KEY) === "1"; } catch { return false; } };
const rememberSignedIn = (v: boolean) => { try { window.localStorage.setItem(SIGNED_KEY, v ? "1" : "0"); } catch { /* ignore */ } };

/** Optimistic bookmark state. Guests keep bookmarks on this device (IndexedDB) and they are merged into the account on sign-in; offline writes by signed-in users are queued and replayed. */
export function useBookmark(locale: Locale, target: BookmarkTargetKind, slug: string, initial: boolean) {
  const s = S[locale];
  const o = O[locale];
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  useEffect(() => setOn(initial), [initial]);
  useEffect(() => {
    if (initial) return;
    let live = true;
    guestHas(target, slug).then((h) => { if (live && h) setOn(true); }).catch(() => {});
    return () => { live = false; };
  }, [initial, target, slug]);

  const localToggle = async (prev: boolean) => {
    try {
      const now = await guestToggle(target, slug);
      setOn(now);
      toast(now ? o.guestSaved : o.guestRemoved);
    } catch { setOn(prev); toast.error(s.failed); }
  };

  const toggle = () => {
    const prev = on;
    setOn(!prev);
    start(async () => {
      try {
        const r = await toggleBookmark({ target, slug });
        if (r.ok) { rememberSignedIn(true); setOn(r.bookmarked); toast.success(r.bookmarked ? s.added : s.removed); return; }
        setOn(prev);
        if (r.code === "SIGN_IN_REQUIRED") { rememberSignedIn(false); await localToggle(prev); }
        else toast.error(s.failed);
      } catch {
        // Network failure: signed-in users queue the write for replay; everyone else keeps it on this device.
        if (knownSignedIn() && (await queueOp({ kind: "bookmark", target, slug, desired: !prev }))) { toast(o.queuedToast); return; }
        await localToggle(prev);
      }
    });
  };
  return { on, pending, toggle };
}

const btn = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-brown text-amber-soft px-4 text-sm font-bold hover:bg-brown-900 disabled:opacity-60";

export function BookmarkButton({ locale, slug, initial }: { locale: Locale; slug: string; initial: boolean }) {
  const s = S[locale];
  const { on, pending, toggle } = useBookmark(locale, "ARTICLE", slug, initial);
  const Icon = on ? BookmarkCheck : Bookmark;
  return (
    <button type="button" onClick={toggle} disabled={pending} aria-pressed={on} className={btn}>
      <Icon size={16} aria-hidden /> {on ? s.bookmarked : s.bookmark}
    </button>
  );
}
