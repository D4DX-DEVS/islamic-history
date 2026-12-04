"use client";
import { useTransition } from "react";
import { setLocale } from "@/i18n/actions";
import type { Locale } from "@/i18n/messages";
import { cn } from "@/lib/utils";

export function LocaleSwitch({ current }: { current: Locale }) {
  const [pending, start] = useTransition();
  const opt = (l: Locale, label: string) => (
    <button
      type="button"
      lang={l}
      aria-pressed={current === l}
      disabled={pending}
      onClick={() => start(() => setLocale(l))}
      className={cn("min-h-11 px-4 text-[13px] font-bold", current === l ? "bg-amber text-ink" : "text-brown hover:bg-cream-200")}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Language" className="flex overflow-hidden rounded-full border border-cream-400">
      {opt("ml", "മലയാളം")}
      {opt("en", "EN")}
    </div>
  );
}
