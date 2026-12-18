"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clearPrivateCaches } from "@/lib/offline/clear-private-caches";
import { signOutQuietly } from "@/server/actions/auth";

// Sign-in / sign-out notifications. Both end in a full page load (the new or cleared session cookie must reach the
// middleware and layouts), so a success message is queued in sessionStorage and shown by <AuthNotice /> on the next page.
// One fixed toast id means a message is never shown twice. Errors are shown at once, on the page where they happen.

type Notice = "signedIn" | "signedOut";
const KEY = "ih-auth-notice";
const ID = "auth-notice";

const TEXT = {
  ml: { signedIn: "വിജയകരമായി ലോഗിൻ ചെയ്തു.", signedOut: "വിജയകരമായി ലോഗൗട്ട് ചെയ്തു.", signOutFailed: "ലോഗൗട്ട് പരാജയപ്പെട്ടു. വീണ്ടും ശ്രമിക്കുക." },
  en: { signedIn: "Successfully logged in.", signedOut: "Successfully logged out.", signOutFailed: "Logout failed. Please try again." },
};
// The CMS is English; the public site follows the page language.
const lang = (): keyof typeof TEXT =>
  typeof window !== "undefined" && (window.location.pathname.startsWith("/admin") || document.documentElement.lang === "en") ? "en" : "ml";

/** Queue the success message for the page about to load. */
export function queueAuthNotice(kind: Notice) {
  try { sessionStorage.setItem(KEY, kind); } catch { /* storage blocked: no message, sign-in still works */ }
}

/** Failed sign-in: the same text the form shows inline, also as an error toast. */
export function authErrorToast(message: string | undefined) {
  if (message) toast.error(message, { id: ID });
}

/** Sign out without the server redirect, so a failure can be reported; on success load `redirectTo`.
 *  Returns false on failure so the caller can let the person try again. */
export async function signOutWithNotice(redirectTo = "/"): Promise<boolean> {
  void clearPrivateCaches();
  try {
    const r = await signOutQuietly();
    if (!r.ok) throw new Error("sign-out failed");
    queueAuthNotice("signedOut");
    window.location.assign(redirectTo);
    return true;
  } catch {
    toast.error(TEXT[lang()].signOutFailed, { id: ID });
    return false;
  }
}

/** One sign-out per click: `pending` turns on at once (so the button can show it is working) and further clicks are
 *  ignored until the request finishes. On success the page navigates away; on failure the button is usable again. */
export function useSignOut(redirectTo = "/") {
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const signOut = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    const ok = await signOutWithNotice(redirectTo);
    if (!ok) { busy.current = false; setPending(false); }
  }, [redirectTo]);
  return { pending, signOut };
}

/** Mounted once in the root layout: shows a queued success message after the page load, then forgets it. */
export function AuthNotice() {
  useEffect(() => {
    let kind: string | null = null;
    try { kind = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* ignore */ }
    if (kind === "signedIn" || kind === "signedOut") toast.success(TEXT[lang()][kind], { id: ID });
  }, []);
  return null;
}
