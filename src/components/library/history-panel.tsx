"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { clearMyHistory, removeHistoryItem } from "@/server/actions/library";
import { getLS } from "@/i18n/strings-library";
import type { Locale } from "@/i18n/messages";

export type HistoryRow = { id: string; slug: string; title: string; readAt: string; percent: number };

export function HistoryPanel({ items, locale, optedOut }: { items: HistoryRow[]; locale: Locale; optedOut: boolean }) {
  const s = getLS(locale);
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const date = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  const shown = items.filter((i) => !gone.includes(i.id));

  const remove = async (i: HistoryRow) => {
    try {
      const r = await removeHistoryItem({ id: i.id });
      if (r.ok) { setGone((g) => [...g, i.id]); toast.success(s.removed); router.refresh(); } else toast.error(s.failed);
    } catch { toast.error(s.failed); }
  };
  const clear = async () => {
    try {
      const r = await clearMyHistory();
      if (r.ok) { setGone(items.map((i) => i.id)); toast.success(s.cleared); router.refresh(); } else toast.error(s.failed);
    } catch { toast.error(s.failed); }
  };

  return (
    <Card className="p-5">
      {optedOut && <p className="mb-3 rounded-xl border border-amber/60 bg-amber-pale/40 p-3 text-sm">{s.historyOptOut}</p>}
      {shown.length === 0 ? (
        <div className="py-6 text-center"><b className="font-head text-lg">{s.historyEmpty}</b><p className="mt-1 text-sm text-brown-600">{s.historyEmptyHint}</p></div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">{s.historyCount(shown.length)}</p>
            <Button variant="outline" size="sm" onClick={() => setConfirm(true)}><Trash2 size={16} aria-hidden /> {s.clearAll}</Button>
          </div>
          <ul className="grid gap-2">
            {shown.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 rounded-xl border border-cream-300 bg-cream-50 p-3">
                <Link href={`/articles/${i.slug}`} className="min-w-0 flex-1 py-1">
                  <span className="block font-semibold underline-offset-4 hover:underline">{i.title}</span>
                  <span className="block text-sm text-brown-600"><time dateTime={i.readAt}>{date.format(new Date(i.readAt))}</time>{i.percent > 0 && ` · ${s.read(i.percent)}`}</span>
                </Link>
                <button type="button" onClick={() => remove(i)} aria-label={s.removeLabel(i.title)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-cream-300 bg-brown text-amber-soft px-3 text-sm font-bold hover:bg-brown-900">
                  <Trash2 size={16} aria-hidden /> {s.remove}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={s.clearTitle} description={s.clearBody} confirmLabel={s.clearConfirm} cancelLabel={s.cancel} onConfirm={clear} />
    </Card>
  );
}
