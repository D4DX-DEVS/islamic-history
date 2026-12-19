import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { integrations } from "@/lib/env";
import { getCurrentUser } from "@/server/session";
import { SignInPanel } from "@/components/account/sign-in-panel";
import { SignInShowcase } from "@/components/account/sign-in-showcase";
import { safeNext } from "@/components/account/auth-utils";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  const { t, locale } = await getMessages();
  const s = S[locale];
  const [intro, timeline, , learn] = s.welcome.steps;
  // Server-only read of env flags; only booleans cross to the client.
  const flags = { google: integrations.google, apple: integrations.apple, sms: integrations.sms };
  // Two panels from large screens up (brand left, sign-in right), filling the window below the header so the whole form
  // is in view; stacked on smaller screens, brand first.
  return (
    <div className="grid overflow-hidden rounded-[28px] border border-cream-300 bg-cream-50/60 shadow-[0_18px_40px_rgba(58,34,20,.12)] lg:min-h-[calc(100dvh-140px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <SignInShowcase appName={t.appName} eyebrow={s.signIn.welcome} title={intro.title} desc={intro.desc} features={[timeline.title, learn.title]} />
      <div className="flex items-center px-5 py-8 sm:px-10 lg:py-6">
        <div className="mx-auto w-full max-w-[420px]">
          <h1 className="mb-1.5 text-center font-head text-[30px] leading-tight">{s.signIn.title}</h1>
          <p className="mb-6 text-center text-sm leading-relaxed text-brown-600">{s.signIn.subtitle}</p>
          <SignInPanel s={s.signIn} a={s.acct} flags={flags} next={next} />
        </div>
      </div>
    </div>
  );
}
