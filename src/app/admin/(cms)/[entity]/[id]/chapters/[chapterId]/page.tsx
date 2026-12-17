import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChapterEditor } from "@/components/admin/books/book-editors";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/states";
import { can } from "@/lib/rbac";
import { getChapterForEdit, getLinksForEdit } from "@/server/cms/books";
import { requireAdmin } from "@/server/session";

type Props = { params: Promise<{ entity: string; id: string; chapterId: string }> };
export const metadata: Metadata = { title: "Chapter · CMS" };

/** Chapter editor: number, name, description, then its sub-headings (ordered) and footnotes. "new" creates one. */
export default async function BookChapterPage({ params }: Props) {
  const { entity, id, chapterId } = await params;
  if (entity !== "books") notFound();
  const user = await requireAdmin();
  const isNew = chapterId === "new";
  const canEdit = can(user.role, "entity.edit");
  if (isNew && !canEdit) notFound();
  const r = await getChapterForEdit(id, isNew ? null : chapterId);
  if (!r.ok && r.code === "NOT_FOUND") notFound();
  const links = !isNew ? await getLinksForEdit({ bookId: id, chapterId }) : null;
  if (!r.ok) return <ErrorState title="Could not load this chapter" hint="Reload the page, or go back to the book." />;
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/admin/books" className="text-brown-500 underline">Books</Link> / <Link href={`/admin/books/${id}`} className="font-ml text-brown-500 underline">{r.book.titleMl}</Link> / {r.chapter ? `Chapter ${r.chapter.number}` : "New chapter"}</p>
      <h1 className="mb-4 flex flex-wrap items-center gap-3 text-[28px] font-bold text-brown">
        {r.chapter ? (canEdit ? `Edit chapter ${r.chapter.number}` : `Chapter ${r.chapter.number}`) : "New chapter"}
        {!canEdit && <Badge tone="info">Read-only for your role</Badge>}
      </h1>
      <ChapterEditor key={r.chapter?.id ?? "new"} data={r} links={links?.ok ? links : undefined} canEdit={canEdit} />
    </>
  );
}
