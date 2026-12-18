"use client";
import { queueAuthNotice } from "@/components/ui/auth-notice";

/**
 * After a successful sign-in/up: full page load to the (already sanitised) target.
 * A hard navigation is used on purpose: the header, cached RSC payloads and the middleware all depend on the new
 * session cookie, and client-side router.refresh()+push can leave a stale "Sign in" header.
 * The "Successfully logged in" message is queued here and shown once the next page has loaded.
 */
export function useAfterAuth(next: string) {
  return () => {
    queueAuthNotice("signedIn");
    window.location.assign(next);
  };
}
