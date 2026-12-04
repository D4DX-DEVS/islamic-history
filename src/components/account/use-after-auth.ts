"use client";

/**
 * After a successful sign-in/up: full page load to the (already sanitised) target.
 * A hard navigation is used on purpose: the header, cached RSC payloads and the middleware all depend on the new
 * session cookie, and client-side router.refresh()+push can leave a stale "Sign in" header.
 */
export function useAfterAuth(next: string) {
  return () => {
    window.location.assign(next);
  };
}
