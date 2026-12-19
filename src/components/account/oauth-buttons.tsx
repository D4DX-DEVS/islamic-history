"use client";
import * as React from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AcctStrings } from "@/i18n/strings-account";
import { cn } from "@/lib/utils";

type Flags = { google: boolean; apple: boolean };

/** `compact`: slim rows (label and "not configured" badge on one line), and the "not configured" note is kept for
 *  screen readers only, since the badges already say it. Used on the sign-in page. */
export function OAuthButtons({ a, labels, flags, next, className, compact = false }: { a: AcctStrings; labels: { google: string; apple: string }; flags: Flags; next: string; className?: string; compact?: boolean }) {
  const [busy, setBusy] = React.useState<string | null>(null);
  const items = [
    { id: "google" as const, label: labels.google, on: flags.google },
    { id: "apple" as const, label: labels.apple, on: flags.apple },
  ];
  return (
    <div className={cn("grid gap-3", className)}>
      {items.map((i) => (
        <Button
          key={i.id}
          type="button"
          variant="ghost"
          disabled={!i.on || busy !== null}
          aria-describedby={i.on ? undefined : "oauth-off"}
          size={compact ? "sm" : undefined}
          className={cn("h-auto w-full flex-wrap justify-between gap-y-1 whitespace-normal py-2 text-left", compact && "min-h-10 flex-nowrap gap-2 px-3 py-1 text-[13px] font-semibold")}
          onClick={() => {
            setBusy(i.id);
            void signIn(i.id, { callbackUrl: next });
          }}
        >
          <span className={compact ? "min-w-0" : undefined}>{busy === i.id ? a.signIn.redirecting : i.label}</span>
          {!i.on && <Badge className={compact ? "shrink-0 px-2 py-0.5 text-[11px]" : undefined}>{a.signIn.providerOff}</Badge>}
        </Button>
      ))}
      {(!flags.google || !flags.apple) && <p id="oauth-off" className={compact ? "sr-only" : "col-span-full text-xs text-brown-600"}>{a.signIn.providerOffHint}</p>}
    </div>
  );
}
