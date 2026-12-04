"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { setLocale } from "@/i18n/actions";
import type { Locale } from "@/i18n/messages";
import { cn } from "@/lib/utils";

const OPTIONS: { id: Locale; label: string }[] = [
  { id: "ml", label: "മലയാളം" },
  { id: "en", label: "English" },
];

// Real control: sets the existing `lang` cookie through the shared server action.
export function LanguageSwitcher({ current, label }: { current: Locale; label: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={current === o.id}
          disabled={pending}
          onClick={() => start(async () => { await setLocale(o.id); router.refresh(); })}
          className={cn(
            "min-h-11 rounded-full border px-5 text-base font-semibold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber",
            current === o.id ? "border-brown bg-brown text-cream" : "border-cream-400 bg-cream-50 hover:bg-cream-200",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
