import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Moon } from "lucide-react";
import { messages } from "@/i18n/messages";
import { S } from "@/i18n/strings-account";
import { getCurrentUser } from "@/server/session";
import { SignUpForm } from "@/components/account/sign-up-form";
import { safeNext } from "@/components/account/auth-utils";

export const metadata: Metadata = { title: { absolute: "Sign up · Islamic History" } };

// Create-account page: one centred card on its own (no site header or footer, no sign-in form behind it). The card has
// the brand band on top, the form below, and links back to sign in, home and guest use.
export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next);
  // The sign-in and sign-up pages are in English; the rest of the public site stays Malayalam.
  const t = messages.en;
  const a = S.en.acct;
  const inHref = next === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`;
  const link = "rounded-lg underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";
  return (
    <div className="flex min-h-[calc(100dvh-32px)] items-center justify-center lg:min-h-[calc(100dvh-24px)]">
      {/* Calm, blurred backdrop behind the card: soft brand-coloured glows, heavily blurred, fixed to the window. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-cream">
        <div className="absolute -start-32 -top-32 size-[460px] rounded-full bg-amber-pale/70 blur-3xl" />
        <div className="absolute -bottom-40 -end-24 size-[520px] rounded-full bg-[#8F5410]/20 blur-3xl" />
        <div className="absolute start-1/2 top-1/3 size-[380px] -translate-x-1/2 rounded-full bg-cream-200/80 blur-3xl" />
        <div className="absolute inset-0 bg-cream-50/30 backdrop-blur-2xl" />
      </div>
      <div className="mx-auto w-full max-w-[420px]">
        <div className="overflow-hidden rounded-[28px] border border-cream-300/80 bg-cream-50/95 shadow-[0_24px_60px_rgba(58,34,20,.18)] backdrop-blur">
          <div className="relative isolate overflow-hidden bg-brown px-7 pb-6 pt-6 text-cream">
            <div className="absolute inset-0 -z-10 bg-banner" aria-hidden />
            <svg aria-hidden viewBox="0 0 240 240" fill="none" stroke="currentColor" className="pointer-events-none absolute -end-12 -top-14 -z-10 size-[190px] text-amber-soft">
              <circle cx="120" cy="120" r="116" strokeOpacity=".16" strokeWidth="1.5" />
              <circle cx="120" cy="120" r="92" strokeOpacity=".24" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
              <g strokeOpacity=".35" strokeWidth="2" strokeLinejoin="round">
                <rect x="62" y="62" width="116" height="116" rx="6" />
                <rect x="62" y="62" width="116" height="116" rx="6" transform="rotate(45 120 120)" />
              </g>
            </svg>
            <Link href="/" className="flex w-fit items-center gap-3 rounded-2xl focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-amber">
              <span className="grid size-10 place-items-center rounded-xl bg-cream-50/10 text-amber-soft ring-1 ring-amber-soft/30">
                <Moon size={22} strokeWidth={1.8} aria-hidden />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="font-head text-[17px] font-bold">{t.appName}</span>
                <span className="font-ui text-[10px] font-semibold uppercase tracking-[.16em] text-amber-soft">Islamic History</span>
              </span>
            </Link>
            <h1 className="mt-4 font-head text-lg leading-tight">{a.signUp.title}</h1>
          </div>

          <div className="px-7 pb-6 pt-5">
            <SignUpForm a={a} next={next} />
            <p className="mt-4 text-center text-sm text-brown-600">
              {a.signUp.haveAccount}{" "}
              <Link href={inHref} className="font-semibold text-brown underline underline-offset-4">{a.signInShort}</Link>
            </p>
          </div>
        </div>

        <nav aria-label="Go back" className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-sm font-semibold text-brown-600">
          <Link href="/" className={`inline-flex min-h-11 items-center gap-2 ${link}`}>
            <ArrowLeft size={16} aria-hidden className="rtl:rotate-180" />
            Back to home
          </Link>
          <Link href="/" className={`inline-flex min-h-11 items-center ${link}`}>{S.en.signIn.guest}</Link>
        </nav>
      </div>
    </div>
  );
}
