import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { getCurrentUser } from "@/server/session";
import { Card } from "@/components/ui/card";
import { SignUpForm } from "@/components/account/sign-up-form";
import { safeNext } from "@/components/account/auth-utils";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  const { locale } = await getMessages();
  const a = S[locale].acct;
  const inHref = next === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`;
  return (
    <div className="mx-auto max-w-lg pb-16">
      <h1 className="mb-2 font-head text-4xl">{a.signUp.title}</h1>
      <p className="mb-6 text-brown-600">{a.signUp.subtitle}</p>
      <Card className="p-5">
        <SignUpForm a={a} next={next} />
        <p className="mt-4 text-sm text-brown-600">
          {a.signUp.haveAccount}{" "}
          <Link href={inHref} className="font-semibold underline underline-offset-4">{a.signInShort}</Link>
        </p>
      </Card>
      <nav aria-label="Back" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-semibold">
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">← {locale === "ml" ? "ഹോമിലേക്ക് മടങ്ങുക" : "Back to home"}</Link>
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">{S[locale].signIn.guest}</Link>
      </nav>
    </div>
  );
}
