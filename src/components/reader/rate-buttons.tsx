"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";
import { TILE_ICON, actionTile } from "./action-tile";
import { rateArticle } from "@/server/actions/account";
import { S } from "@/i18n/strings-userdata";
import type { Locale } from "@/i18n/messages";

const chosen = "bg-amber-soft text-brown hover:bg-amber-soft";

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
    <div role="group" aria-label={s.rateGroup} className="contents md:inline-flex md:gap-3">
      <button type="button" onClick={() => rate(true)} disabled={pending} aria-pressed={rating === true} title={s.helpful} className={cn(actionTile, rating === true && chosen)}>
        <ThumbsUp size={TILE_ICON} aria-hidden /><span className="sr-only">{s.helpful}</span>
      </button>
      <button type="button" onClick={() => rate(false)} disabled={pending} aria-pressed={rating === false} title={s.notHelpful} className={cn(actionTile, rating === false && chosen)}>
        <ThumbsDown size={TILE_ICON} aria-hidden /><span className="sr-only">{s.notHelpful}</span>
      </button>
    </div>
  );
}
