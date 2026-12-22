"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { rateArticle } from "@/server/actions/account";
import { S } from "@/i18n/strings-userdata";
import type { Locale } from "@/i18n/messages";

const btn = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] px-4 text-sm font-bold disabled:opacity-60";

export function RateButtons({ locale, slug, initial }: { locale: Locale; slug: string; initial: boolean | null }) {
  const s = S[locale];
  const router = useRouter();
  const [rating, setRating] = useState<boolean | null>(initial);
  const [pending, start] = useTransition();
  useEffect(() => setRating(initial), [initial]);

  const rate = (helpful: boolean) => {
    const prev = rating;
    setRating(helpful);
    start(async () => {
      try {
        const r = await rateArticle({ slug, helpful });
        if (r.ok) { toast.success(s.rateThanks); return; }
        setRating(prev);
        if (r.code === "SIGN_IN_REQUIRED") toast(s.signInToRate, { action: { label: s.signIn, onClick: () => router.push("/sign-in") } });
        else toast.error(s.failed);
      } catch {
        setRating(prev);
        toast.error(s.failed);
      }
    });
  };

  return (
    <div role="group" aria-label={s.rateGroup} className="inline-flex flex-wrap gap-2">
      <button type="button" onClick={() => rate(true)} disabled={pending} aria-pressed={rating === true} className={`${btn} ${rating === true ? "bg-amber-soft text-brown" : "bg-brown text-amber-soft hover:bg-brown-900"}`}>
        <ThumbsUp size={16} aria-hidden /> {s.helpful}
      </button>
      <button type="button" onClick={() => rate(false)} disabled={pending} aria-pressed={rating === false} className={`${btn} ${rating === false ? "bg-amber-soft text-brown" : "bg-brown text-amber-soft hover:bg-brown-900"}`}>
        <ThumbsDown size={16} aria-hidden /> {s.notHelpful}
      </button>
    </div>
  );
}
