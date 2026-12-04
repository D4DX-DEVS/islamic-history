import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/session";
import { getArticleForEdit } from "@/server/cms/articles";
import { ArticleEditor } from "@/components/admin/articles/article-editor";

export const metadata: Metadata = { title: "Edit article · CMS" };
type Props = { params: Promise<{ id: string }> };

export default async function EditArticlePage({ params }: Props) {
  const user = await requireAdmin();
  const { id } = await params;
  const data = await getArticleForEdit(user, id);
  if (!data) notFound();
  const eras = await db.era.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true, topics: { orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } } } });
  return <ArticleEditor data={data} eras={eras.map((e) => ({ id: e.id, name: e.nameEn, topics: e.topics.map((t) => ({ id: t.id, name: t.nameEn })) }))} />;
}
