"use client";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { LIMITS } from "@/server/library/schemas";
import { useHighlights } from "./highlights-layer";
import type { HighlightView } from "@/server/library/highlights";

const SWATCH: Record<string, string> = { amber: "bg-[#E8A040]", green: "bg-[#4CA064]", blue: "bg-[#4682C8]", pink: "bg-[#DC6496]" };

function Entry({ h }: { h: HighlightView }) {
  const c = useHighlights()!;
  const { s } = c;
  const [note, setNote] = useState(h.note ?? "");
  const [busy, setBusy] = useState(false);
  const missing = h.lang === c.lang && c.unmatched.has(h.id);
  const dirty = note.trim() !== (h.note ?? "");
  return (
    <li id={`hl-${h.id}`} className={`rounded-xl border p-3 ${c.focusId === h.id ? "border-amber bg-amber/10" : "border-cream-300 bg-cream-50"}`}>
      <blockquote lang={h.lang} className="text-sm leading-7"><span className={`me-2 inline-block size-3 rounded-full align-middle ${SWATCH[h.color] ?? SWATCH.amber}`} aria-hidden />{h.text}</blockquote>
      {missing && <p role="status" className="mt-1 text-xs font-bold text-[color:var(--danger)]">{s.passageChanged}: {s.passageChangedHint}</p>}
      {h.lang !== c.lang && <p className="mt-1 text-xs text-brown-600">{s.otherLang} ({h.lang === "ml" ? "മലയാളം" : "English"})</p>}
      <label className="mt-2 block text-xs font-bold text-brown-600" htmlFor={`n-${h.id}`}>{s.noteLabel}</label>
      <Textarea id={`n-${h.id}`} rows={2} maxLength={LIMITS.note} value={note} onChange={(e) => setNote(e.target.value)} placeholder={s.notePlaceholder} className="mt-1 text-sm" />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {dirty && <Button size="sm" disabled={busy} onClick={async () => { setBusy(true); await c.saveNote(h.id, note); setBusy(false); }}>{s.save}</Button>}
        {!missing && <Button size="sm" variant="ghost" onClick={() => c.jumpTo(h.id)}>{s.jump}</Button>}
        <div role="group" aria-label={s.colour} className="flex gap-1">
          {Object.keys(SWATCH).map((k) => (
            <button key={k} type="button" aria-pressed={h.color === k} aria-label={s.colours[k]} onClick={() => c.setColor(h.id, k)} className="grid size-11 place-items-center rounded-full">
              <span className={`size-5 rounded-full ${SWATCH[k]} ${h.color === k ? "ring-2 ring-brown ring-offset-2" : ""}`} />
            </button>
          ))}
        </div>
        <Button size="sm" variant="ghost" className="ms-auto" onClick={() => c.remove(h.id)} aria-label={`${s.deleteHighlight}: ${h.text.slice(0, 40)}`}><Trash2 size={16} aria-hidden /> {s.delete}</Button>
      </div>
    </li>
  );
}

/** Notes panel (all highlights of this article) + the "add note" composer for the current selection. */
export function NotesPanel() {
  const c = useHighlights();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const open = c?.composerOpen;
  useEffect(() => { if (!open) setText(""); }, [open]);
  useEffect(() => {
    if (c?.panelOpen && c.focusId) document.getElementById(`hl-${c.focusId}`)?.scrollIntoView({ block: "nearest" });
  }, [c?.panelOpen, c?.focusId]);
  if (!c) return null;
  const { s } = c;
  return (
    <>
      <Dialog open={c.panelOpen} onOpenChange={c.setPanelOpen}>
        <DialogContent closeLabel={s.close} className="max-h-[85vh] max-w-xl overflow-y-auto">
          <DialogTitle>{s.notesPanel}</DialogTitle>
          <DialogDescription className="mt-1 text-sm text-brown-600">{c.paintSupported ? s.selectHint : s.paintUnsupported}</DialogDescription>
          {c.status === "guest" ? <p className="mt-4 text-sm">{s.guestToolbar}</p>
            : c.highlights.length === 0 ? <p className="mt-4 text-sm">{s.noHighlightsHere}</p>
            : <ul className="mt-4 grid gap-3">{c.highlights.map((h) => <Entry key={h.id} h={h} />)}</ul>}
        </DialogContent>
      </Dialog>
      <Dialog open={!!open} onOpenChange={c.setComposerOpen}>
        <DialogContent closeLabel={s.close}>
          <DialogTitle>{s.addNote}</DialogTitle>
          <blockquote className="mt-2 max-h-32 overflow-auto rounded-lg bg-cream-100 p-2 text-sm">{c.sel?.text}</blockquote>
          <label htmlFor="new-note" className="mt-3 block text-sm font-bold">{s.noteLabel}</label>
          <Textarea id="new-note" rows={4} maxLength={LIMITS.note} value={text} onChange={(e) => setText(e.target.value)} placeholder={s.notePlaceholder} className="mt-1" />
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => c.setComposerOpen(false)}>{s.cancel}</Button>
            <Button size="sm" disabled={busy || !c.sel} onClick={async () => { setBusy(true); const ok = await c.highlightSelection("amber", text); setBusy(false); if (ok) c.setComposerOpen(false); }}>{s.save}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
