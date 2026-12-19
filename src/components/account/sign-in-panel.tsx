import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { AccountStrings, AcctStrings } from "@/i18n/strings-account";
import { EmailSignInForm } from "./email-sign-in-form";
import { OAuthButtons } from "./oauth-buttons";

type Flags = { google: boolean; apple: boolean; sms: boolean };

// One column, no boxes: email and password first, then "or" and the Google / Apple buttons, then guest and privacy.
// Kept short on purpose: no subtitle or extra notes (the "not configured" hint stays for screen readers).
// (Phone OTP sign-in is not offered on this page for now; PhoneOtpForm is kept for when it returns.)
export function SignInPanel({ s, a, flags, next }: { s: AccountStrings["signIn"]; a: AcctStrings; flags: Flags; next: string }) {
  const signUpHref = next === "/" ? "/sign-up" : `/sign-up?next=${encodeURIComponent(next)}`;
  return (
    <div className="flex flex-col gap-3">
      <section aria-labelledby="si-email-title" className="flex flex-col gap-3">
        <h2 id="si-email-title" className="sr-only">{a.signIn.emailTitle}</h2>
        <EmailSignInForm a={a} labels={{ email: s.emailLabel, password: s.passwordLabel }} next={next} />
        <p className="text-center text-sm text-brown-600">
          {a.signIn.noAccount}{" "}
          <Link href={signUpHref} className="font-semibold text-brown underline underline-offset-4">{a.signIn.createAccount}</Link>
        </p>
      </section>

      <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[.12em] text-brown-500" role="separator">
        <span aria-hidden className="h-px flex-1 bg-cream-300" />
        {s.or}
        <span aria-hidden className="h-px flex-1 bg-cream-300" />
      </div>

      <OAuthButtons a={a} labels={{ google: s.google, apple: s.apple }} flags={flags} next={next} className="gap-2" compact />

      <div className="border-t border-cream-300 pt-3">
        <Button asChild variant="accent" size="sm" className="w-full lg:min-h-10"><Link href="/">{s.guest}</Link></Button>
      </div>
      <p className="text-center text-xs text-brown-600">
        {s.legal} <Link href="/privacy" className="underline underline-offset-4">{s.privacy}</Link>
      </p>
    </div>
  );
}
