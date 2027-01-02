"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { FieldsForm } from "@/components/admin/crud/fields-form";
import {
  deleteChapterAction, deleteFootnoteAction, deleteIntroAction, deleteSubheadingAction, moveSubheadingAction,
  saveChapterAction, saveFootnoteAction, saveIntroAction, saveLinksAction, saveSubheadingAction,
} from "@/server/actions/cms-books";
import { SubheadingPictures } from "./subheading-pictures";
import { chapterFields, footnoteFields, introFields, linkFields, subheadingFields } from "@/server/cms/books-fields";
import { emptyValues } from "@/server/cms/crud/values";
import type { BookTree, ChapterEdit, FootnoteOwner, FootnoteRow, IntroEdit, LinksEdit, SubheadingRow } from "@/server/cms/books";

type Del = { label: string; run: () => Promise<{ ok: boolean; error?: string }>; after?: () => void } | null;

function useDelete() {
  const router = useRouter();
  const [del, setDel] = React.useState<Del>(null);
  const dialog = (
    <ConfirmDialog
      open={!!del} onOpenChange={(o) => !o && setDel(null)} title="Delete permanently?"
      description={del ? `${del.label} will be permanently deleted.` : undefined} confirmLabel="Delete" cancelLabel="Cancel"
      onConfirm={async () => {
        if (!del) return;
        const r = await del.run();
        if (r.ok) { toast.success("Deleted"); if (del.after) del.after(); else router.refresh(); } else toast.error(r.error ?? "Could not delete.");
      }}
    />
  );
  return { ask: setDel, dialog };
}

const IconBtn = ({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) => (
  <Button type="button" variant="ghost" size="icon" onClick={onClick} aria-label={label} title={label} disabled={disabled}>{children}</Button>
);

/** On the book's edit page: the Introduction (separate section) and the chapter list. */
export function BookStructure({ tree, canEdit }: { tree: BookTree; canEdit: boolean }) {
  const { ask, dialog } = useDelete();
  const base = `/admin/books/${tree.book.id}`;
  return (
    <div className="mt-6 grid gap-5">
      <Card className="p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brown">Introduction (Aamukham)</h2>
          {tree.book.published && <Link href={`/books/${tree.book.slug}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-semibold text-brown-500 underline">View on website <ExternalLink size={14} aria-hidden /></Link>}
        </div>
        <p className="mb-3 text-sm text-brown-600">Kept separate from the chapters. It has its own text, numbered parts, signature and footnotes.</p>
        {tree.intro ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cream-300 bg-cream-100 px-4 py-3">
            <span className="text-sm"><b className="font-ml">{tree.intro.titleMl}</b><span className="ml-2 text-brown-600">{tree.intro.parts} parts · {tree.intro.footnotes} footnotes</span> {!tree.intro.published && <Badge tone="neutral">Hidden</Badge>}</span>
            <Link href={`${base}/introduction`} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold text-brown underline"><Pencil size={15} aria-hidden />{canEdit ? "Edit introduction" : "View introduction"}</Link>
          </div>
        ) : canEdit ? (
          <Link href={`${base}/introduction`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brown underline"><Plus size={16} aria-hidden />Add introduction</Link>
        ) : <p className="text-sm text-brown-600">No introduction yet.</p>}
      </Card>

      <Card className="p-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-brown">Chapters <span className="text-sm font-normal text-brown-600">({tree.chapters.length})</span></h2>
          {canEdit && <Link href={`${base}/chapters/new`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-brown underline"><Plus size={16} aria-hidden />Add chapter</Link>}
        </div>
        {tree.chapters.length === 0 ? <p className="text-sm text-brown-600">No chapters yet.</p> : (
          <ul>
            {tree.chapters.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 border-b border-cream-300/70 py-2 last:border-0">
                <Link href={`${base}/chapters/${c.id}`} className="min-w-0 text-sm hover:underline">
                  <span className="me-2 inline-block min-w-16 font-bold text-brown-500">അധ്യായം {c.number}</span>
                  <b className="font-ml">{c.nameMl}</b>
                  <span className="ml-2 text-brown-600">{c.subheadings} sub-headings · {c.footnotes} footnotes</span>
                  {!c.published && <> <Badge tone="neutral">Hidden</Badge></>}
                </Link>
                <span className="flex shrink-0">
                  <Link href={`${base}/chapters/${c.id}`} aria-label={`Edit chapter ${c.number}`} title="Edit" className="inline-flex size-11 items-center justify-center rounded-xl hover:bg-cream-200"><Pencil size={16} /></Link>
                  {canEdit && <IconBtn label={`Delete chapter ${c.number}`} onClick={() => ask({ label: `Chapter ${c.number} "${c.nameMl}" with its sub-headings and footnotes`, run: () => deleteChapterAction(tree.book.id, c.id) })}><Trash2 size={16} /></IconBtn>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {dialog}
    </div>
  );
}

function FootnoteWarnings({ check }: { check: { missing: number[]; unused: number[] } }) {
  if (!check.missing.length && !check.unused.length) return null;
  return (
    <div className="mb-3 rounded-xl border border-amber bg-amber/15 px-3 py-2 text-sm">
      {check.missing.length > 0 && <p>The text refers to footnote{check.missing.length > 1 ? "s" : ""} {check.missing.map((n) => `[^${n}]`).join(", ")}, which {check.missing.length > 1 ? "do" : "does"} not exist yet.</p>}
      {check.unused.length > 0 && <p>Footnote{check.unused.length > 1 ? "s" : ""} {check.unused.join(", ")} {check.unused.length > 1 ? "are" : "is"} not referenced in the text.</p>}
    </div>
  );
}

function FootnotesEditor({ bookId, owner, footnotes, check, canEdit }: { bookId: string; owner: FootnoteOwner; footnotes: FootnoteRow[]; check: { missing: number[]; unused: number[] }; canEdit: boolean }) {
  const router = useRouter();
  const { ask, dialog } = useDelete();
  const [editing, setEditing] = React.useState<string | "new" | null>(null);
  const next = Math.max(0, ...footnotes.map((f) => f.number), ...check.missing) + 1;
  const initial = () => {
    const f = footnotes.find((x) => x.id === editing);
    return f ? { number: String(f.number), text: f.text } : { ...emptyValues(footnoteFields), number: String(check.missing[0] ?? next) };
  };
  return (
    <Card className="p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-brown">Footnotes <span className="text-sm font-normal text-brown-600">({footnotes.length})</span></h2>
        {canEdit && <Button type="button" size="sm" variant="ghost" onClick={() => setEditing("new")}><Plus size={16} />Add footnote</Button>}
      </div>
      <FootnoteWarnings check={check} />
      {editing === "new" && <FormBox>{form()}</FormBox>}
      {footnotes.length === 0 ? <p className="text-sm text-brown-600">No footnotes yet. Write [^1] in the text where footnote 1 belongs.</p> : (
        <ol>
          {footnotes.map((f) => (
            <li key={f.id} className="border-b border-cream-300/70 py-2 last:border-0">
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm"><b className="me-2 text-brown-500">{f.number}.</b><span className="font-ml">{f.text}</span></span>
                {canEdit && (
                  <span className="flex shrink-0">
                    <IconBtn label={`Edit footnote ${f.number}`} onClick={() => setEditing(f.id)}><Pencil size={16} /></IconBtn>
                    <IconBtn label={`Delete footnote ${f.number}`} onClick={() => ask({ label: `Footnote ${f.number}`, run: () => deleteFootnoteAction(bookId, owner, f.id) })}><Trash2 size={16} /></IconBtn>
                  </span>
                )}
              </div>
              {editing === f.id && <FormBox>{form()}</FormBox>}
            </li>
          ))}
        </ol>
      )}
      {dialog}
    </Card>
  );
  function form() {
    const id = editing === "new" ? null : editing;
    return (
      <FieldsForm
        key={`fn-${editing}`} idPrefix="fn" fields={footnoteFields} initial={initial()} options={{}}
        submitLabel={id ? "Save footnote" : "Add footnote"}
        onSubmit={(v) => saveFootnoteAction(bookId, owner, id, v)}
        onSaved={() => { setEditing(null); router.refresh(); }}
        extraActions={<Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Button>}
      />
    );
  }
}

const FormBox = ({ children }: { children: React.ReactNode }) => <div className="my-3 rounded-xl border border-cream-300 bg-cream-100 p-4">{children}</div>;

export function IntroEditor({ data, canEdit }: { data: IntroEdit; canEdit: boolean }) {
  const router = useRouter();
  const { ask, dialog } = useDelete();
  const bookId = data.book.id;
  const initial = data.intro?.values ?? { ...emptyValues(introFields), titleMl: "ആമുഖം", titleEn: "Introduction", published: true };
  return (
    <div className="grid gap-5">
      <Card className="p-6">
        <FieldsForm
          fields={introFields} initial={initial} options={{}} readOnly={!canEdit} idPrefix="intro"
          submitLabel={data.intro ? "Save introduction" : "Create introduction"}
          onSubmit={(v) => saveIntroAction(bookId, v)}
          onSaved={() => { toast.success("Saved"); router.refresh(); }}
          extraActions={canEdit && data.intro ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => ask({ label: "The introduction and its footnotes", run: () => deleteIntroAction(bookId), after: () => router.push(`/admin/books/${bookId}`) })}><Trash2 size={15} />Delete introduction</Button>
          ) : undefined}
        />
      </Card>
      {data.intro ? <FootnotesEditor bookId={bookId} owner={{ kind: "intro", id: data.intro.id }} footnotes={data.footnotes} check={data.check} canEdit={canEdit} />
        : <p className="text-sm text-brown-600">Create the introduction first, then add its footnotes.</p>}
      {dialog}
    </div>
  );
}

export function ChapterEditor({ data, links, canEdit }: { data: ChapterEdit; links?: LinksEdit; canEdit: boolean }) {
  const router = useRouter();
  const { ask, dialog } = useDelete();
  const bookId = data.book.id;
  const created = React.useRef<string | null>(null);
  const chapter = data.chapter;
  const initial = chapter?.values ?? { ...emptyValues(chapterFields), number: String(data.nextNumber), published: true };
  return (
    <div className="grid gap-5">
      <Card className="p-6">
        <FieldsForm
          fields={chapterFields} initial={initial} options={{}} readOnly={!canEdit} idPrefix="ch"
          submitLabel={chapter ? "Save chapter" : "Create chapter"}
          onSubmit={async (v) => { const r = await saveChapterAction(bookId, chapter?.id ?? null, v); if (r.ok && !chapter) created.current = r.id; return r; }}
          onSaved={() => {
            toast.success("Saved");
            if (created.current) router.push(`/admin/books/${bookId}/chapters/${created.current}`); else router.refresh();
          }}
          extraActions={canEdit && chapter ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => ask({ label: `Chapter ${chapter.number} with its sub-headings and footnotes`, run: () => deleteChapterAction(bookId, chapter.id), after: () => router.push(`/admin/books/${bookId}`) })}><Trash2 size={15} />Delete chapter</Button>
          ) : undefined}
        />
      </Card>
      {chapter ? (
        <>
          <SubheadingsEditor bookId={bookId} chapterId={chapter.id} rows={data.subheadings} canEdit={canEdit} />
          <FootnotesEditor bookId={bookId} owner={{ kind: "chapter", id: chapter.id }} footnotes={data.footnotes} check={data.check} canEdit={canEdit} />
          {links && <LinksEditor bookId={bookId} chapterId={chapter.id} data={links} canEdit={canEdit} />}
        </>
      ) : <p className="text-sm text-brown-600">Create the chapter first, then add its sub-headings, footnotes and related content.</p>}
      {dialog}
    </div>
  );
}

function SubheadingsEditor({ bookId, chapterId, rows, canEdit }: { bookId: string; chapterId: string; rows: SubheadingRow[]; canEdit: boolean }) {
  const router = useRouter();
  const { ask, dialog } = useDelete();
  const [editing, setEditing] = React.useState<string | "new" | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [picturesOf, setPicturesOf] = React.useState<string | null>(null);
  const move = async (id: string, dir: "up" | "down") => {
    setBusy(true);
    const r = await moveSubheadingAction(bookId, chapterId, id, dir);
    setBusy(false);
    if (r.ok) router.refresh(); else toast.error(r.error);
  };
  const form = (id: string | null) => {
    const row = rows.find((r) => r.id === id);
    return (
      <FormBox>
        <FieldsForm
          key={`sh-${id ?? "new"}`} idPrefix="sh" fields={subheadingFields} options={{}}
          initial={row ? { headingMl: row.headingMl, headingEn: row.headingEn ?? "", body: row.body, ...row.years } : emptyValues(subheadingFields)}
          submitLabel={id ? "Save sub-heading" : "Add sub-heading"}
          onSubmit={(v) => saveSubheadingAction(bookId, chapterId, id, v)}
          onSaved={() => { setEditing(null); router.refresh(); }}
          extraActions={<Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Button>}
        />
      </FormBox>
    );
  };
  return (
    <Card className="p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-brown">Sub-headings <span className="text-sm font-normal text-brown-600">({rows.length})</span></h2>
        {canEdit && <Button type="button" size="sm" variant="ghost" onClick={() => setEditing("new")}><Plus size={16} />Add sub-heading</Button>}
      </div>
      <p className="mb-2 text-sm text-brown-600">Shown in this order on the website, after the opening text. Saving a sub-heading also updates its article, unless that article was edited separately.</p>
      {rows.length === 0 ? <p className="text-sm text-brown-600">No sub-headings yet.</p> : (
        <ol>
          {rows.map((r, i) => (
            <li key={r.id} className="border-b border-cream-300/70 py-2 last:border-0">
              <div className="flex items-center justify-between gap-3 max-sm:flex-wrap">
                <span className="min-w-0 text-sm"><b className="me-2 text-brown-500">{i + 1}.</b><b className="font-ml">{r.headingMl}</b><span className="ml-2 text-brown-600">{r.body.length.toLocaleString()} characters</span>{r.article && <Link href={`/admin/articles/${r.article.id}`} className="ml-2 font-semibold text-brown-500 underline">Article</Link>}</span>
                {canEdit && (
                  <span className="flex shrink-0">
                    <Button type="button" variant="ghost" size="sm" aria-expanded={picturesOf === r.id} aria-label={`Pictures of "${r.headingMl}" (${r.pictures.length})`} onClick={() => setPicturesOf(picturesOf === r.id ? null : r.id)}><ImagePlus size={16} aria-hidden />{r.pictures.length ? `Pictures (${r.pictures.length})` : "Add picture"}</Button>
                    <IconBtn label={`Move "${r.headingMl}" up`} onClick={() => move(r.id, "up")} disabled={busy || i === 0}><ArrowUp size={16} /></IconBtn>
                    <IconBtn label={`Move "${r.headingMl}" down`} onClick={() => move(r.id, "down")} disabled={busy || i === rows.length - 1}><ArrowDown size={16} /></IconBtn>
                    <IconBtn label={`Edit "${r.headingMl}"`} onClick={() => setEditing(r.id)}><Pencil size={16} /></IconBtn>
                    <IconBtn label={`Delete "${r.headingMl}"`} onClick={() => ask({ label: `Sub-heading "${r.headingMl}"`, run: () => deleteSubheadingAction(bookId, chapterId, r.id) })}><Trash2 size={16} /></IconBtn>
                  </span>
                )}
              </div>
              {picturesOf === r.id && <SubheadingPictures bookId={bookId} chapterId={chapterId} row={r} onClose={() => setPicturesOf(null)} />}
              {editing === r.id && form(r.id)}
            </li>
          ))}
        </ol>
      )}
      {editing === "new" && form(null)}
      {dialog}
    </Card>
  );
}

/** Links a book (chapterId null) or a chapter to existing eras, articles, places, events, timeline entries and maps.
 *  Visitors see them as "Related content"; each linked page lists this chapter under "In books". */
export function LinksEditor({ bookId, chapterId, data, canEdit }: { bookId: string; chapterId: string | null; data: LinksEdit; canEdit: boolean }) {
  const router = useRouter();
  const total = Object.values(data.values).reduce((n, ids) => n + ids.length, 0);
  return (
    <Card className="p-5">
      <h2 className="text-lg font-bold text-brown">Related content <span className="text-sm font-normal text-brown-600">({total} linked)</span></h2>
      <p className="mb-4 text-sm text-brown-600">
        Link existing records to this {chapterId ? "chapter" : "book"}. The website shows them as “Related content”, and each linked page shows this {chapterId ? "chapter" : "book"} under “In books”.
        Only published records appear on the website. Nothing is copied: remove a link here and the record itself stays.
      </p>
      <FieldsForm
        fields={linkFields} initial={data.values} options={data.options} readOnly={!canEdit} idPrefix={chapterId ? "chl" : "bkl"}
        submitLabel="Save links"
        onSubmit={(v) => saveLinksAction(bookId, chapterId, v)}
        onSaved={() => { toast.success("Links saved"); router.refresh(); }}
      />
    </Card>
  );
}
