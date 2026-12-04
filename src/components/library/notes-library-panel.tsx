"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { editHighlight, removeHighlight } from "@/server/actions/library";
import { getLS } from "@/i18n/strings-library";
import type { Locale } from "@/i18n/messages";

export type NoteRow = { id: string; slug: string; articleTitle: string; text: string; note: string | null; color: string; lang: "ml" | "en"; createdAt: string };
const DOT: Record<string, string> = { amber: "bg-[#E8A040]", green: "bg-[#4CA064]", blue: "bg-[#4682C8]", pink: "bg-[#DC6496]" };

function Row({ h, locale }: { h: NoteRow; locale: Locale }) {
  const s = getLS(locale);
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(h.note ?? "");
  const [confirm, setConfirm] = useState(false);
  const save = async () => {
    try { const r = await editHighlight({ id: h.id, note: note.trim() || null }); if (r.ok) { toast.success(s.noteSaved); setEditing(false); router.refresh(); } else toast.error(s.failed); } catch { toast.error(s.failed); }
  };
  const del = async () => {
    try { const r = await removeHighlight({ id: h.id }); if (r.ok) { toast.success(s.deleted); router.refresh(); } else toast.error(s.failed); } catch { toast.error(s.failed); }
  };
  return (
    <li className="rounded-xl border border-cream-300 bg-cream-50 p-3">
      <blockquote lang={h.lang} className="text-sm leading-7"><span className={`me-2 inline-block size-3 rounded-full align-middle ${DOT[h.color] ?? DOT.amber}`} aria-hidden />{h.text}</blockquote>
      {editing ? (
        <div className="mt-2">
          <label htmlFor={`ln-${h.id}`} className="text-xs font-bold text-brown-600">{s.noteLabel}</label>
          <Textarea id={`ln-${h.id}`} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1 text-sm" />
          <div className="mt-2 flex gap-2"><Button size="sm" onClick={save}>{s.save}</Button><Button size="sm" variant="ghost" onClick={() => setEditing(false)}>{s.cancel}</Button></div>
        </div>
      ) : <p className="mt-1 whitespace-pre-wrap text-sm text-brown-600">{h.note ?? s.noNote}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button asChild size="sm" variant="ghost"><Link href={`/articles/${h.slug}?h=${h.id}`}>{s.jump}</Link></Button>
        {!editing && <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>{s.editNote}</Button>}
        <Button size="sm" variant="ghost" onClick={() => setConfirm(true)} aria-label={`${s.deleteHighlight}: ${h.text.slice(0, 40)}`}><Trash2 size={16} aria-hidden /> {s.delete}</Button>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title={s.deleteHighlight} description={h.text.slice(0, 120)} confirmLabel={s.deleteConfirm} cancelLabel={s.cancel} onConfirm={del} />
    </li>
  );
}

export function NotesLibraryPanel({ items, locale }: { items: NoteRow[]; locale: Locale }) {
  const s = getLS(locale);
  const groups = new Map<string, { title: string; rows: NoteRow[] }>();
  for (const h of items) { const g = groups.get(h.slug) ?? { title: h.articleTitle, rows: [] }; g.rows.push(h); groups.set(h.slug, g); }
  return (
    <Card className="p-5">
      {items.length === 0 ? (
        <div className="py-6 text-center"><b className="font-head text-lg">{s.notesEmpty}</b><p className="mt-1 text-sm text-brown-600">{s.notesEmptyHint}</p></div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="font-semibold">{s.notesPanel} ({items.length})</p>
            <Button asChild variant="outline" size="sm"><Link href="/library/export">{s.exportLink}</Link></Button>
          </div>
          <div className="grid gap-5">
            {[...groups.entries()].map(([slug, g]) => (
              <section key={slug} aria-label={g.title}>
                <h3 className="mb-2 font-head text-lg font-bold"><Link href={`/articles/${slug}`} className="underline-offset-4 hover:underline">{g.title}</Link></h3>
                <ul className="grid gap-2">{g.rows.map((h) => <Row key={h.id} h={h} locale={locale} />)}</ul>
              </section>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
