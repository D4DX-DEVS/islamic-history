"use client";
import { clearPrivateCaches } from "@/lib/offline/clear-private-caches";
import { signOutAction } from "@/server/actions/auth";

/** Sign-out form that first clears the offline page cache (it can hold HTML with the signed-in header). */
export function SignOutForm({ children }: { children: React.ReactNode }) {
  return <form action={signOutAction} onSubmit={() => { void clearPrivateCaches(); }}>{children}</form>;
}
