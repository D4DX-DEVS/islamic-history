"use client";
import * as React from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { AcctStrings } from "@/i18n/strings-account";

type Flags = { google: boolean; apple: boolean };

export function OAuthButtons({ a, labels, flags, next }: { a: AcctStrings; labels: { google: string; apple: string }; flags: Flags; next: string }) {
  const [busy, setBusy] = React.useState<string | null>(null);
  const items = [
    { id: "google" as const, label: labels.google, on: flags.google },
    { id: "apple" as const, label: labels.apple, on: flags.apple },
  ];
  return (
    <div className="grid gap-3">
      {items.map((i) => (
        <Button
          key={i.id}
          type="button"
          variant="ghost"
          disabled={!i.on || busy !== null}
          aria-describedby={i.on ? undefined : "oauth-off"}
          className="h-auto w-full flex-wrap justify-between gap-y-1 whitespace-normal py-2 text-left"
          onClick={() => {
            setBusy(i.id);
            void signIn(i.id, { callbackUrl: next });
          }}
        >
          <span>{busy === i.id ? a.signIn.redirecting : i.label}</span>
          {!i.on && <Badge>{a.signIn.providerOff}</Badge>}
        </Button>
      ))}
      {(!flags.google || !flags.apple) && <p id="oauth-off" className="text-xs text-brown-600">{a.signIn.providerOffHint}</p>}
    </div>
  );
}
