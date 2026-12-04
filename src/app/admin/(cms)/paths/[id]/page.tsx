import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/session";
import { getPathForEdit, pathPickerOptions } from "@/server/cms/paths";
import { PathEditor } from "@/components/admin/paths/path-editor";

export const metadata: Metadata = { title: "Edit learning path" };

export default async function PathEditPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin("quiz.manage");
  const { id } = await params;
  const loaded = id === "new" ? null : await getPathForEdit(id);
  if (id !== "new" && !loaded) notFound();
  const options = await pathPickerOptions();
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/paths" className="text-brown-500 underline underline-offset-4">Learning paths</Link> / {loaded ? loaded.slug : "New"}</p>
      <h1 className="mb-4 text-[28px] font-bold text-brown">{loaded ? "Edit learning path" : "New learning path"}</h1>
      <PathEditor
        options={options}
        isDemo={loaded?.isDemo ?? false}
        initialItems={loaded?.items ?? []}
        initial={loaded?.path ?? { titleMl: "", titleEn: "", descriptionMl: "", descriptionEn: "", certificate: false, featured: false, published: false, items: [] }}
      />
    </>
  );
}
