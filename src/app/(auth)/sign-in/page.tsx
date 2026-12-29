import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { messages } from "@/i18n/messages";
import { S } from "@/i18n/strings-account";
import { integrations } from "@/lib/env";
import { getCurrentUser } from "@/server/session";
import { SignInPanel } from "@/components/account/sign-in-panel";
import { SignInShowcase } from "@/components/account/sign-in-showcase";
import { safeNext } from "@/components/account/auth-utils";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/site/logo";

export const metadata: Metadata = { title: { absolute: "Sign in · Islamic History" } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  // The sign-in and sign-up pages are in English; the rest of the public site stays Malayalam.
  const t = messages.en;
  const s = S.en;
  const [intro, timeline, , learn] = s.welcome.steps;
  // Server-only read of env flags; only booleans cross to the client.
  const flags = { google: integrations.google, apple: integrations.apple, sms: integrations.sms };
  // Two panels from large screens up (brand left, sign-in right), filling the window so the whole form
  // is in view; stacked on smaller screens, brand first.
  return (
    <div className="mx-auto grid max-w-[1040px] overflow-hidden rounded-[28px] border border-cream-300 bg-cream-50/60 shadow-[0_18px_40px_rgba(58,34,20,.12)] lg:min-h-[calc(100dvh-24px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <SignInShowcase appName={t.appName} eyebrow={s.signIn.welcome} title={intro.title} desc={intro.desc} features={[timeline.title, learn.title]} />
      {/* Right panel. From large screens up "Back to home" sits in the panel's top corner (out of the flow, as on the
          reference design) so the form itself stays short enough to fit the window without scrolling. */}
      <div className="relative flex flex-col items-center justify-center px-5 py-6 sm:px-10 lg:py-4">
        <div className="mb-2 w-full max-w-[380px] lg:absolute lg:start-8 lg:top-3 lg:mb-0 lg:w-auto">
          <Link href="/" className="inline-flex min-h-11 items-center lg:min-h-9 gap-2 rounded-lg text-sm font-semibold text-brown-600 hover:text-brown focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
            <ArrowLeft size={17} aria-hidden className="rtl:rotate-180" />
            Back to home
          </Link>
        </div>
        <div className="mx-auto w-full max-w-[380px] lg:pt-8">
          <div className="mb-2 flex justify-center">
            <Logo name={t.appName} />
          </div>
          <h1 className="mb-5 text-center font-head text-[color:var(--heading)] text-xl leading-tight">{s.signIn.title}</h1>
          <SignInPanel s={s.signIn} a={s.acct} flags={flags} next={next} />
        </div>
      </div>
    </div>
  );
}
