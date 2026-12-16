import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IntroEditor } from "@/components/admin/books/book-editors";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/states";
import { can } from "@/lib/rbac";
import { getIntroForEdit } from "@/server/cms/books";
import { requireAdmin } from "@/server/session";

type Props = { params: Promise<{ entity: string; id: string }> };
export const metadata: Metadata = { title: "Introduction · CMS" };

/** The book's Introduction (Aamukham): a section of its own, not a chapter. */
export default async function BookIntroPage({ params }: Props) {
  const { entity, id } = await params;
  if (entity !== "books") notFound();
  const user = await requireAdmin();
  const r = await getIntroForEdit(id);
  if (!r.ok && r.code === "NOT_FOUND") notFound();
  if (!r.ok) return <ErrorState title="Could not load the introduction" hint="Reload the page, or go back to the book." />;
  const canEdit = can(user.role, "entity.edit");
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/admin/books" className="text-brown-500 underline">Books</Link> / <Link href={`/admin/books/${id}`} className="font-ml text-brown-500 underline">{r.book.titleMl}</Link> / Introduction</p>
      <h1 className="mb-4 flex flex-wrap items-center gap-3 text-[28px] font-bold text-brown">
        {r.intro ? (canEdit ? "Edit introduction" : "Introduction") : "Add introduction"}
        {!canEdit && <Badge tone="info">Read-only for your role</Badge>}
      </h1>
      <IntroEditor data={r} canEdit={canEdit} />
    </>
  );
}
