"use client";
import { Loader2 } from "lucide-react";
import { signOutAction } from "@/server/actions/auth";
import { useSignOut } from "@/components/ui/auth-notice";

/** Sign-out button. Once the page is interactive one click signs out in place: the button shows a spinner and ignores
 *  further clicks until the request finishes, then the page loads `redirectTo` (or the button is usable again if it
 *  failed). Before the page is interactive, the plain form action still signs out. */
export function SignOutForm({ className, children, redirectTo = "/" }: { className?: string; children: React.ReactNode; redirectTo?: string }) {
  const { pending, signOut } = useSignOut(redirectTo);
  return (
    <form action={signOutAction} onSubmit={(e) => { e.preventDefault(); void signOut(); }}>
      <button type="submit" disabled={pending} aria-busy={pending} className={className}>
        {children}
        {pending && <Loader2 size={16} aria-hidden className="ms-auto animate-spin" />}
      </button>
    </form>
  );
}
