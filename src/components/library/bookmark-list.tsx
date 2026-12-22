"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toaster";
import { toggleBookmark } from "@/server/actions/account";
import { S } from "@/i18n/strings-userdata";
import type { Locale } from "@/i18n/messages";

export type BookmarkRow = { id: string; target: "ARTICLE" | "PERSON" | "EVENT" | "PLACE"; slug: string; title: string; href: string };

export function BookmarkList({ items, locale }: { items: BookmarkRow[]; locale: Locale }) {
  const s = S[locale];
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const [pending, start] = useTransition();

  const remove = (b: BookmarkRow) =>
    start(async () => {
      try {
        const r = await toggleBookmark({ target: b.target, slug: b.slug });
        if (r.ok) { setGone((g) => [...g, b.id]); toast.success(s.removed); router.refresh(); }
        else toast.error(s.failed);
      } catch {
        toast.error(s.failed);
      }
    });

  const shown = items.filter((b) => !gone.includes(b.id));
  return (
    <Card className="p-5">
      <p className="mb-3 font-semibold">{s.lib.items(shown.length)}</p>
      <ul className="grid gap-2">
        {shown.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-cream-300 bg-cream-50 p-3">
            <Link href={b.href} className="min-w-0 flex-1 py-2">
              <span className="block text-xs font-bold text-brown-500">{s.lib.kinds[b.target]}</span>
              <span className="block font-semibold underline-offset-4 hover:underline">{b.title}</span>
            </Link>
            <button
              type="button"
              onClick={() => remove(b)}
              disabled={pending}
              aria-label={s.lib.removeLabel(b.title)}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cream-300 bg-brown text-amber-soft px-3 text-sm font-bold hover:bg-brown-900 disabled:opacity-60"
            >
              <Trash2 size={16} aria-hidden /> {s.lib.remove}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
