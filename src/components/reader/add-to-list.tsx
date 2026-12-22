"use client";
import { useState } from "react";
import Link from "next/link";
import { ListPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { addArticleToList, createReadingList, getListsForArticle, removeArticleFromList } from "@/server/actions/library";
import { getLS } from "@/i18n/strings-library";
import type { Locale } from "@/i18n/messages";

type Row = { id: string; name: string; has: boolean };

export function AddToList({ slug, locale }: { slug: string; locale: Locale }) {
  const s = getLS(locale);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [guest, setGuest] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const r = await getListsForArticle({ slug });
      if (r.ok) setRows(r.lists); else if (r.code === "SIGN_IN_REQUIRED") setGuest(true); else toast.error(s.failed);
    } catch { toast.error(s.failed); }
  };
  const toggle = async (l: Row) => {
    setBusy(true);
    try {
      const r = l.has ? await removeArticleFromList({ listId: l.id, slug }) : await addArticleToList({ listId: l.id, slug });
      if (r.ok) { setRows((x) => x?.map((y) => (y.id === l.id ? { ...y, has: !l.has } : y)) ?? x); toast.success(l.has ? s.removedFrom(l.name) : s.addedTo(l.name)); }
      else toast.error(r.code === "LIMIT" ? s.limit : s.failed);
    } catch { toast.error(s.failed); } finally { setBusy(false); }
  };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const r = await createReadingList({ name });
      if (!r.ok) { toast.error(r.code === "LIMIT" ? s.limit : s.failed); return; }
      const a = await addArticleToList({ listId: r.id, slug });
      setName("");
      if (a.ok) toast.success(s.addedTo(name.trim()));
      await load();
    } catch { toast.error(s.failed); } finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setRows(null); setGuest(false); void load(); }} aria-haspopup="dialog"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--line)] bg-brown text-amber-soft px-4 text-sm font-bold hover:bg-brown-900">
        <ListPlus size={16} aria-hidden /> {s.addToList}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={s.close}>
          <DialogTitle>{s.addToListTitle}</DialogTitle>
          {guest ? (
            <div className="mt-4"><p className="text-sm">{s.signInToUse}</p><Button asChild size="sm" className="mt-3"><Link href="/sign-in">{s.signIn}</Link></Button></div>
          ) : (
            <>
              {rows && rows.length === 0 && <p className="mt-3 text-sm text-brown-600">{s.noListsYet}</p>}
              <ul className="mt-3 grid gap-1">
                {rows?.map((l) => (
                  <li key={l.id}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-cream-200">
                      <input type="checkbox" checked={l.has} disabled={busy} onChange={() => toggle(l)} className="size-5" />
                      <span>{l.name}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <form onSubmit={create} className="mt-4 flex gap-2">
                <label className="sr-only" htmlFor="atl-new">{s.listName}</label>
                <Input id="atl-new" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder={s.listName} />
                <Button type="submit" size="sm" disabled={busy || !name.trim()}>{s.create}</Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
