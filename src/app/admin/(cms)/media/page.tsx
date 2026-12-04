import type { Metadata } from "next";
import { requireAdmin } from "@/server/session";
import { listMedia } from "@/server/cms/media";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { MediaGrid } from "@/components/admin/media/media-grid";
import { Pager } from "@/components/admin/media/pager";
import { UploadForm } from "@/components/admin/media/upload-form";
import { MEDIA_KIND_FILTERS } from "@/components/admin/media/schema";

export const metadata: Metadata = { title: "Media library" };

export default async function MediaPage({ searchParams }: { searchParams: Promise<{ q?: string; kind?: string; view?: string; page?: string }> }) {
  await requireAdmin("media.manage");
  const sp = await searchParams;
  const kind = (MEDIA_KIND_FILTERS as readonly string[]).includes(sp.kind ?? "") ? sp.kind : undefined;
  const view = sp.view === "list" ? "list" : "grid";
  let data;
  try {
    data = await listMedia({ q: sp.q, kind, page: Number(sp.page) || 1 });
  } catch {
    return <ErrorState title="Could not load the media library" hint="Please refresh the page." />;
  }
  return (
    <>
      <h1 className="mb-4 text-[28px] font-bold text-brown">Media library</h1>
      <UploadForm />
      <form className="my-4 flex flex-wrap gap-3" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search captions, credit, licence" aria-label="Search media" className="max-w-xs" />
        <Select name="kind" defaultValue={kind ?? ""} aria-label="Type filter" className="max-w-[12rem]">
          <option value="">All types</option><option value="IMAGE">Images</option><option value="AUDIO">Audio</option><option value="VIDEO">Video</option>
        </Select>
        <Select name="view" defaultValue={view} aria-label="Layout" className="max-w-[10rem]"><option value="grid">Grid</option><option value="list">List</option></Select>
        <Button type="submit" variant="outline" size="sm">Filter</Button>
      </form>
      {data.items.length === 0 ? <EmptyState title="No media found" hint="Upload a file above, or clear the filters." /> : <MediaGrid items={data.items.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() }))} view={view} />}
      <Pager base="/admin/media" params={{ q: sp.q, kind, view: view === "list" ? "list" : undefined }} page={data.page} pages={data.pages} total={data.total} />
    </>
  );
}
