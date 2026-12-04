import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AccountStrings, AcctStrings } from "@/i18n/strings-account";
import { EmailSignInForm } from "./email-sign-in-form";
import { PhoneOtpForm } from "./phone-otp-form";
import { OAuthButtons } from "./oauth-buttons";

type Flags = { google: boolean; apple: boolean; sms: boolean };

export function SignInPanel({ s, a, flags, next }: { s: AccountStrings["signIn"]; a: AcctStrings; flags: Flags; next: string }) {
  const signUpHref = next === "/" ? "/sign-up" : `/sign-up?next=${encodeURIComponent(next)}`;
  return (
    <div className="grid gap-5">
      <Card className="grid gap-4 p-5">
        <OAuthButtons a={a} labels={{ google: s.google, apple: s.apple }} flags={flags} next={next} />
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 font-head text-xl">{a.signIn.emailTitle}</h2>
        <EmailSignInForm a={a} labels={{ email: s.emailLabel, password: s.passwordLabel }} next={next} />
        <p className="mt-4 text-sm text-brown-600">
          {a.signIn.noAccount}{" "}
          <Link href={signUpHref} className="font-semibold underline underline-offset-4">{a.signIn.createAccount}</Link>
        </p>
      </Card>
      <Card className="p-5">
        <h2 className="mb-3 font-head text-xl">{a.signIn.phoneTitle}</h2>
        <PhoneOtpForm a={a} labels={{ phone: s.phoneLabel, phoneHint: s.phoneHint, send: s.sendOtp }} next={next} />
        {!flags.sms && <p className="mt-3 text-xs text-brown-600">{s.smsNotConfigured}</p>}
      </Card>
      <p className="text-center text-sm text-brown-600">{a.signIn.guestNote}</p>
      <Button asChild size="lg" variant="accent"><Link href="/">{s.guest}</Link></Button>
      <p className="text-center text-xs text-brown-600">
        {s.legal} <Link href="/privacy" className="underline underline-offset-4">{s.privacy}</Link>
      </p>
    </div>
  );
}
