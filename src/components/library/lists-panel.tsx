"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { createReadingList, deleteReadingList, removeArticleFromList, renameReadingList } from "@/server/actions/library";
import { getLS } from "@/i18n/strings-library";
import type { Locale } from "@/i18n/messages";

export type ListRow = { id: string; name: string; items: { slug: string; title: string }[] };

export function ListsPanel({ lists, locale }: { lists: ListRow[]; locale: Locale }) {
  const s = getLS(locale);
  const router = useRouter();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [del, setDel] = useState<ListRow | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<{ ok: boolean; code?: string }>, okMsg: string) => {
    setBusy(true);
    try {
      const r = await fn();
      if (r.ok) { toast.success(okMsg); router.refresh(); return true; }
      toast.error(r.code === "LIMIT" ? s.limit : s.failed);
    } catch { toast.error(s.failed); } finally { setBusy(false); }
    return false;
  };

  return (
    <Card className="p-5">
      <form className="mb-4 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (name.trim() && await run(() => createReadingList({ name }), s.created)) setName(""); }}>
        <label htmlFor="new-list" className="sr-only">{s.listName}</label>
        <Input id="new-list" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={s.listName} className="max-w-xs flex-1" />
        <Button type="submit" size="sm" disabled={busy || !name.trim()}>{s.newList}</Button>
      </form>
      {lists.length === 0 ? (
        <div className="py-6 text-center"><b className="font-head text-lg">{s.listsEmpty}</b><p className="mt-1 text-sm text-brown-600">{s.listsEmptyHint}</p></div>
      ) : (
        <ul className="grid gap-3">
          {lists.map((l) => (
            <li key={l.id} className="rounded-xl border border-cream-300 bg-cream-50 p-3">
              <div className="flex flex-wrap items-center gap-2">
                {editing === l.id ? (
                  <form className="flex flex-1 flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (editName.trim() && await run(() => renameReadingList({ id: l.id, name: editName }), s.saved)) setEditing(null); }}>
                    <label htmlFor={`rn-${l.id}`} className="sr-only">{s.listName}</label>
                    <Input id={`rn-${l.id}`} value={editName} onChange={(e) => setEditName(e.target.value)} maxLength={80} className="max-w-xs flex-1" autoFocus />
                    <Button type="submit" size="sm" disabled={busy}>{s.save}</Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>{s.cancel}</Button>
                  </form>
                ) : (
                  <>
                    <h3 className="font-head text-lg font-bold">{l.name}</h3>
                    <span className="text-sm text-brown-600">{s.items(l.items.length)}</span>
                    <div className="ms-auto flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => { setEditing(l.id); setEditName(l.name); }} aria-label={`${s.rename}: ${l.name}`}><Pencil size={16} aria-hidden /> {s.rename}</Button>
                      <Button size="sm" variant="ghost" onClick={() => setDel(l)} aria-label={`${s.deleteList}: ${l.name}`}><Trash2 size={16} aria-hidden /> {s.deleteList}</Button>
                    </div>
                  </>
                )}
              </div>
              {l.items.length === 0 ? <p className="mt-2 text-sm text-brown-600">{s.listEmptyItems}</p> : (
                <ul className="mt-2 grid gap-1">
                  {l.items.map((a) => (
                    <li key={a.slug} className="flex items-center justify-between gap-2">
                      <Link href={`/articles/${a.slug}`} className="flex min-h-11 flex-1 items-center underline-offset-4 hover:underline">{a.title}</Link>
                      <button type="button" disabled={busy} aria-label={s.removeFromList(a.title)} onClick={() => run(() => removeArticleFromList({ listId: l.id, slug: a.slug }), s.removed)} className="grid size-11 place-items-center rounded-full hover:bg-amber/20"><X size={18} aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} title={s.deleteTitle} description={del ? `${del.name}. ${s.deleteBody}` : undefined} confirmLabel={s.deleteConfirm} cancelLabel={s.cancel}
        onConfirm={async () => { if (del) await run(() => deleteReadingList({ id: del.id }), s.deleted); }} />
    </Card>
  );
}
