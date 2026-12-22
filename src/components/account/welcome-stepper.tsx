"use client";
import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { S } from "@/i18n/strings-account";
import type { Locale } from "@/i18n/messages";

export function WelcomeStepper({ locale }: { locale: Locale }) {
  const s = S[locale].welcome;
  const [i, setI] = React.useState(0);
  const n = s.steps.length;
  const step = s.steps[i];
  const last = i === n - 1;
  return (
    <Card className="mx-auto flex max-w-xl flex-col gap-6 p-6 sm:p-10">
      <div className="flex items-center justify-between">
        <span className="text-sm text-brown-600" aria-live="polite">{s.step(i + 1, n)}</span>
        <Link href="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-brown-500 underline underline-offset-4">{s.skip}</Link>
      </div>
      <div aria-hidden className="flex items-center justify-center gap-2">
        {s.steps.map((_, k) => (
          <span key={k} className={`h-2.5 rounded-full ${k === i ? "w-7 bg-amber" : "w-2.5 bg-cream-400"}`} />
        ))}
      </div>
      <div className="flex min-h-[170px] flex-col items-center justify-center gap-3 text-center" aria-live="polite">
        <h1 className="font-head text-[color:var(--heading)] text-3xl leading-snug">{step.title}</h1>
        <p className="leading-8 text-brown-600">{step.desc}</p>
      </div>
      {last ? (
        <div className="grid gap-3">
          <Button asChild size="lg" variant="accent"><Link href="/">{s.guest}</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/sign-in">{s.signIn}</Link></Button>
        </div>
      ) : null}
      <div className="flex justify-between gap-3">
        <Button type="button" variant="ghost" size="sm" disabled={i === 0} onClick={() => setI(i - 1)}>{s.back}</Button>
        {!last && <Button type="button" size="sm" onClick={() => setI(i + 1)}>{s.next}</Button>}
      </div>
    </Card>
  );
}
