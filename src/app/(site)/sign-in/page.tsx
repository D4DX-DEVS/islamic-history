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
  return (
    <div className="pb-16">
      {/* Two panels from large screens up (brand left, sign-in right); stacked on smaller screens, brand first. */}
      <div className="grid overflow-hidden rounded-[28px] border border-cream-300 bg-cream-50/60 shadow-[0_18px_40px_rgba(58,34,20,.12)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <SignInShowcase appName={t.appName} eyebrow={s.signIn.welcome} title={intro.title} desc={intro.desc} features={[timeline, learn]} />
        <div className="px-5 py-8 sm:px-10 sm:py-10 lg:py-12">
          <div className="mx-auto max-w-[520px]">
            <h1 className="mb-2 font-head text-4xl">{s.signIn.title}</h1>
            <p className="mb-6 text-brown-600">{s.signIn.subtitle}</p>
            <SignInPanel s={s.signIn} a={s.acct} flags={flags} next={next} />
          </div>
        </div>
      </div>
    </div>
  );
}
