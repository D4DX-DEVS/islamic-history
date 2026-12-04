import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/server/session";
import { listPathsAdmin } from "@/server/cms/paths";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { Pager } from "@/components/admin/media/pager";

export const metadata: Metadata = { title: "Learning paths" };

export default async function PathsPage({ searchParams }: { searchParams: Promise<{ q?: string; published?: string; page?: string }> }) {
  await requireAdmin("quiz.manage");
  const sp = await searchParams;
  const published = sp.published === "yes" || sp.published === "no" ? sp.published : undefined;
  let data;
  try {
    data = await listPathsAdmin({ q: sp.q, published, page: Number(sp.page) || 1 });
  } catch {
    return <ErrorState title="Could not load learning paths" hint="Please refresh the page." />;
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold text-brown">Learning paths</h1>
        <Button asChild size="sm"><Link href="/admin/paths/new"><Plus size={16} aria-hidden /> New path</Link></Button>
      </div>
      <form className="mb-4 flex flex-wrap gap-3" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search title or slug" aria-label="Search learning paths" className="max-w-xs" />
        <Select name="published" defaultValue={published ?? ""} aria-label="Published filter" className="max-w-[12rem]">
          <option value="">All statuses</option><option value="yes">Published</option><option value="no">Unpublished</option>
        </Select>
        <Button type="submit" variant="outline" size="sm">Filter</Button>
      </form>
      {data.items.length === 0 ? (
        <EmptyState title="No learning paths found" hint="Create a path, or clear the filters." />
      ) : (
        <Table>
          <thead><tr><Th>Title</Th><Th>Items</Th><Th>Flags</Th><Th>Status</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
          <tbody>
            {data.items.map((p) => (
              <tr key={p.id}>
                <Td><b>{p.titleEn || p.titleMl}</b>{p.titleEn && <div className="text-xs text-brown-600">{p.titleMl}</div>}</Td>
                <Td>{p.itemCount}</Td>
                <Td><span className="flex gap-1.5">{p.featured && <Badge tone="info">Featured</Badge>}{p.certificate && <Badge tone="neutral">Certificate</Badge>}</span></Td>
                <Td><span className="flex gap-1.5"><Badge tone={p.published ? "success" : "neutral"}>{p.published ? "Published" : "Unpublished"}</Badge>{p.isDemo && <Badge tone="amber">DEMO</Badge>}</span></Td>
                <Td><Link href={`/admin/paths/${p.id}`} className="font-semibold text-brown-500 underline underline-offset-4">Edit</Link></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pager base="/admin/paths" params={{ q: sp.q, published }} page={data.page} pages={data.pages} total={data.total} />
    </>
  );
}
