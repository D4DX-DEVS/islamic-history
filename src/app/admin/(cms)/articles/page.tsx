import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { requireAdmin } from "@/server/session";
import { PAGE_SIZE, STATUSES, listArticles } from "@/server/cms/articles";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { StatusBadge } from "@/components/admin/articles/status-badge";
import { ArticleSearchInput } from "@/components/admin/articles/article-search-input";
import { STATUS_LABEL, TRANSLATION_LABEL } from "@/i18n/strings-admin-articles";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Articles · CMS" };
type SP = { status?: string; era?: string; topic?: string; en?: string; q?: string; page?: string };

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  let result: Awaited<ReturnType<typeof listArticles>> | null = null;
  try {
    result = await listArticles(user, { ...sp, page });
  } catch (e) {
    console.error(e);
  }
  const [eras, topics] = await Promise.all([
    db.era.findMany({ orderBy: { sortOrder: "asc" }, select: { slug: true, nameEn: true } }),
    db.topic.findMany({ orderBy: [{ era: { sortOrder: "asc" } }, { sortOrder: "asc" }], select: { slug: true, nameEn: true } }),
  ]);
  const href = (over: Partial<SP>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...over })) if (v) p.set(k, String(v));
    const s = p.toString();
    return `/admin/articles${s ? `?${s}` : ""}`;
  };
  const canCreate = can(user.role, "article.edit.ml");

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold text-brown">Articles</h1>
        {canCreate ? (
          <Button asChild size="sm"><Link href="/admin/articles/new"><Plus size={16} aria-hidden />New article</Link></Button>
        ) : (
          <span className="text-sm text-brown-600">Your role cannot create articles.</span>
        )}
      </div>

      {!result ? (
        <ErrorState title="Could not load articles" hint="Check the database connection and reload the page." />
      ) : (
        <>
          <nav aria-label="Status" className="mb-4 flex flex-wrap gap-2">
            {[{ key: "", label: "All", n: result.all }, ...STATUSES.map((s) => ({ key: s as string, label: STATUS_LABEL[s], n: result.counts[s] }))].map((t) => (
              <Link key={t.key || "all"} href={href({ status: t.key || undefined, page: undefined })} aria-current={(sp.status ?? "") === t.key ? "page" : undefined}
                className={cn("inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold", (sp.status ?? "") === t.key ? "border-brown bg-brown text-amber-soft" : "border-cream-400 bg-cream-50 text-brown hover:bg-cream-200")}>
                {t.label}<span className="rounded-full bg-amber/30 px-2 text-xs text-ink">{t.n}</span>
              </Link>
            ))}
          </nav>

          <Form action="/admin/articles" className="mb-4 flex flex-wrap items-end gap-3 rounded-card border border-cream-300 bg-cream-50 p-4">
            {sp.status && <input type="hidden" name="status" value={sp.status} />}
            <label className="flex min-w-[200px] flex-1 flex-col gap-1 text-sm font-semibold">Search title
              <Suspense fallback={<Input name="q" defaultValue={sp.q ?? ""} placeholder="Malayalam or English title" />}>
                <ArticleSearchInput placeholder="Malayalam or English title" />
              </Suspense>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Era
              <Select key={sp.era ?? ""} name="era" defaultValue={sp.era ?? ""}><option value="">All eras</option>{eras.map((e) => <option key={e.slug} value={e.slug}>{e.nameEn}</option>)}</Select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">Topic
              <Select key={sp.topic ?? ""} name="topic" defaultValue={sp.topic ?? ""}><option value="">All topics</option>{topics.map((t) => <option key={t.slug} value={t.slug}>{t.nameEn}</option>)}</Select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold">English translation
              <Select key={sp.en ?? ""} name="en" defaultValue={sp.en ?? ""}><option value="">Any</option>{Object.entries(TRANSLATION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </label>
            <Button type="submit" variant="outline" size="sm">Filter</Button>
            {(sp.q || sp.era || sp.topic || sp.en) && (
              <Button asChild variant="ghost" size="sm"><Link href={href({ q: undefined, era: undefined, topic: undefined, en: undefined, page: undefined })}>Clear</Link></Button>
            )}
          </Form>

          {result.items.length === 0 ? (
            <EmptyState title="No articles match" hint="Change the filters or create a new article." />
          ) : (
            <Table>
              <thead><tr><Th>Title (Malayalam)</Th><Th>Era</Th><Th>Status</Th><Th>English</Th><Th>Version</Th><Th>Updated</Th><Th>Flags</Th></tr></thead>
              <tbody>
                {result.items.map((a) => (
                  <tr key={a.id}>
                    <Td className="max-w-[320px]">
                      <Link href={`/admin/articles/${a.id}`} className="font-semibold text-brown underline-offset-4 hover:underline" lang="ml">{a.titleMl || "(untitled)"}</Link>
                      {a.titleEn && <div className="truncate text-xs text-brown-600">{a.titleEn}</div>}
                    </Td>
                    <Td>{a.eraName}</Td>
                    <Td><StatusBadge status={a.status} /></Td>
                    <Td><Badge tone={a.enStatus === "DONE" ? "success" : a.enStatus === "IN_PROGRESS" ? "info" : "neutral"}>{TRANSLATION_LABEL[a.enStatus]}</Badge></Td>
                    <Td>v{a.version}</Td>
                    <Td className="whitespace-nowrap">{a.updatedAt.slice(0, 16).replace("T", " ")} UTC</Td>
                    <Td>{a.isDemo && <Badge tone="amber" title="Sample content, not verified history">DEMO</Badge>}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>{result.total} article{result.total === 1 ? "" : "s"} · page {result.page} of {result.pages} · {PAGE_SIZE} per page</span>
            <span className="flex gap-2">
              {result.page > 1 && <Button asChild variant="ghost" size="sm"><Link href={href({ page: String(result.page - 1) })}>Previous</Link></Button>}
              {result.page < result.pages && <Button asChild variant="ghost" size="sm"><Link href={href({ page: String(result.page + 1) })}>Next</Link></Button>}
            </span>
          </div>
        </>
      )}
    </>
  );
}
