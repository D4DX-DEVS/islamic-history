import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/session";
import { NewArticleForm } from "@/components/admin/articles/new-article-form";

export const metadata: Metadata = { title: "New article · CMS" };

export default async function NewArticlePage() {
  await requireAdmin("article.edit.ml");
  const eras = await db.era.findMany({ orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true, topics: { orderBy: { sortOrder: "asc" }, select: { id: true, nameEn: true } } } });
  return (
    <>
      <h1 className="mb-4 text-[28px] font-bold text-brown">New article</h1>
      <NewArticleForm eras={eras.map((e) => ({ id: e.id, name: e.nameEn, topics: e.topics.map((t) => ({ id: t.id, name: t.nameEn })) }))} />
    </>
  );
}
