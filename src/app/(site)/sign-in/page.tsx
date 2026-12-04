import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { integrations } from "@/lib/env";
import { getCurrentUser } from "@/server/session";
import { SignInPanel } from "@/components/account/sign-in-panel";
import { safeNext } from "@/components/account/auth-utils";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  const { locale } = await getMessages();
  const s = S[locale];
  // Server-only read of env flags; only booleans cross to the client.
  const flags = { google: integrations.google, apple: integrations.apple, sms: integrations.sms };
  return (
    <div className="mx-auto max-w-lg pb-16">
      <h1 className="mb-2 font-head text-4xl">{s.signIn.title}</h1>
      <p className="mb-6 text-brown-600">{s.signIn.subtitle}</p>
      <SignInPanel s={s.signIn} a={s.acct} flags={flags} next={next} />
    </div>
  );
}
