"use client";
import { useEffect } from "react";
import { toast } from "@/components/ui/toaster";
import { mergeGuestData } from "@/server/actions/sync";
import { S } from "@/i18n/strings-offline";
import type { Locale } from "@/i18n/messages";
import { guestClear, guestList } from "@/lib/offline/guest-library";
import { flushOutbox, pendingCount } from "@/lib/offline/sync-client";
import { OnlineBadge } from "./online-badge";

/**
 * Mounted once in the root layout: registers the service worker (production only: in dev it would cache stale chunks),
 * replays the offline outbox when connectivity returns, and merges guest-local bookmarks once the user is signed in.
 */
export function SwRegister({ locale }: { locale: Locale }) {
  useEffect(() => {
    const s = S[locale];
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => { /* unsupported or blocked: the app works without it */ });
    }

    let busy = false;
    const sync = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        if ((await pendingCount()) > 0) {
          const r = await flushOutbox();
          if (r.sent > 0) toast.success(s.synced(r.sent));
        }
        const local = await guestList();
        if (local.length > 0) {
          const r = await mergeGuestData({ bookmarks: local.map((b) => ({ target: b.target, slug: b.slug })) });
          if (r.ok) { await guestClear(); if (r.merged > 0) toast.success(s.guestMerged(r.merged)); } // guests get SIGN_IN_REQUIRED: keep local data
        }
      } catch { /* offline or server error: try again on the next trigger */ } finally { busy = false; }
    };

    void sync();
    const onMsg = (e: MessageEvent) => { if (e.data?.type === "FLUSH_OUTBOX") void sync(); };
    window.addEventListener("online", sync);
    navigator.serviceWorker?.addEventListener("message", onMsg);
    return () => { window.removeEventListener("online", sync); navigator.serviceWorker?.removeEventListener("message", onMsg); };
  }, [locale]);

  return <OnlineBadge locale={locale} />;
}
