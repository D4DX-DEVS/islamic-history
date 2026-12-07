import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ArticleSearchInput } from "@/components/admin/articles/article-search-input";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { PAGE_SIZE, type ListRow } from "@/server/cms/crud/service";
import type { ColumnDef, EntityDef, Opt } from "@/server/cms/crud/types";
import { DeleteButton } from "./delete-button";

export type ListParams = { q: string; page: number; sort: string; dir: "asc" | "desc"; filters: Record<string, string> };

const humanize = (v: string) => v.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase());
const fmtDate = (d: unknown) => (d instanceof Date ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "");

function Cell({ col, value }: { col: ColumnDef; value: unknown }) {
  if (col.kind === "bool") return <Badge tone={value ? "success" : "neutral"}>{value ? "Yes" : "No"}</Badge>;
  if (col.kind === "date") {
    if (!value && col.name === "sentAt") return <Badge tone="neutral">Not sent</Badge>;
    return <span>{value ? fmtDate(value) : "-"}</span>;
  }
  if (value == null || value === "") return <span className="text-brown-600">-</span>;
  if (col.kind === "enum") return <span>{humanize(String(value))}</span>;
  if (col.name.endsWith("Ml")) return <span lang="ml" className="font-ml">{String(value)}</span>;
  if (col.name.endsWith("Ar")) return <span lang="ar" dir="rtl" className="font-ar text-base">{String(value)}</span>;
  return <span>{String(value)}</span>;
}

function href(key: string, p: ListParams, patch: Partial<ListParams> & { sort?: string }) {
  const n = { ...p, ...patch };
  const u = new URLSearchParams();
  if (n.q) u.set("q", n.q);
  if (n.page > 1) u.set("page", String(n.page));
  if (n.sort) { u.set("sort", n.sort); u.set("dir", n.dir); }
  for (const [k, v] of Object.entries(n.filters)) if (v) u.set(`f_${k}`, v);
  const s = u.toString();
  return `/admin/${key}${s ? `?${s}` : ""}`;
}

export function EntityList({ def, rows, total, page, pages, params, options, canEdit }: {
  def: EntityDef; rows: ListRow[]; total: number; page: number; pages: number; params: ListParams; options: Record<string, Opt[]>; canEdit: boolean;
}) {
  const filterFields = (def.filters ?? []).map((n) => def.fields.find((f) => f.name === n)!).filter(Boolean);
  const filtered = !!params.q || Object.values(params.filters).some(Boolean);
  const optsFor = (f: (typeof filterFields)[number]): Opt[] => (f.type === "boolean" ? [{ value: "true", label: "Yes" }, { value: "false", label: "No" }] : f.options ?? options[f.name] ?? []);
  return (
    <>
      <Form action={`/admin/${def.key}`} role="search" className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <label htmlFor="q" className="text-sm font-semibold">Search</label>
          <Suspense fallback={<Input id="q" name="q" defaultValue={params.q} placeholder={`Search ${def.plural.toLowerCase()}…`} />}>
            <ArticleSearchInput id="q" placeholder={`Search ${def.plural.toLowerCase()}…`} />
          </Suspense>
        </div>
        {filterFields.map((f) => (
          <div key={f.name} className="flex flex-col gap-1.5">
            <label htmlFor={`f_${f.name}`} className="text-sm font-semibold">{f.label}</label>
            <Select key={params.filters[f.name] ?? ""} id={`f_${f.name}`} name={`f_${f.name}`} defaultValue={params.filters[f.name] ?? ""} className="min-w-36">
              <option value="">All</option>
              {optsFor(f).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </div>
        ))}
        {params.sort && <><input type="hidden" name="sort" value={params.sort} /><input type="hidden" name="dir" value={params.dir} /></>}
        <Button type="submit" size="sm">Apply</Button>
        {filtered && <Button asChild variant="ghost" size="sm"><Link href={`/admin/${def.key}`}>Clear</Link></Button>}
      </Form>

      {rows.length === 0 ? (
        <EmptyState
          title={filtered ? "Nothing matches your search" : `No ${def.plural.toLowerCase()} yet`}
          hint={filtered ? "Try different words or clear the filters." : canEdit ? "Use the New button to add the first one." : undefined}
        />
      ) : (
        <Table>
          <caption className="sr-only">{def.plural}</caption>
          <thead>
            <tr>
              {def.columns.map((c) => {
                const active = params.sort === c.name || (!params.sort && def.sort.field === c.name);
                const dir = params.sort === c.name ? params.dir : def.sort.dir;
                return (
                  <Th key={c.name} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : undefined}>
                    {c.sortable ? (
                      <Link href={href(def.key, params, { sort: c.name, dir: active && dir === "asc" ? "desc" : "asc", page: 1 })} className="inline-flex min-h-11 items-center gap-1 hover:underline">
                        {c.label}{active && (dir === "asc" ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />)}
                      </Link>
                    ) : c.label}
                  </Th>
                );
              })}
              <Th className="text-right">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const title = String(r.cells[def.labelField] ?? r.cells[def.columns[0].name] ?? r.id);
              return (
                <tr key={r.id}>
                  {def.columns.map((c, i) => (
                    <Td key={c.name}>
                      {i === 0 ? <Link href={`/admin/${def.key}/${r.id}`} className="font-semibold text-brown underline-offset-2 hover:underline"><Cell col={c} value={r.cells[c.name]} /></Link> : <Cell col={c} value={r.cells[c.name]} />}
                    </Td>
                  ))}
                  <Td className="whitespace-nowrap text-right">
                    <span className="inline-flex items-center gap-2">
                      <Button asChild variant="ghost" size="sm"><Link href={`/admin/${def.key}/${r.id}`}>{canEdit ? "Edit" : "View"}</Link></Button>
                      {canEdit && <DeleteButton compact entityKey={def.key} id={r.id} label={title} entityLabel={def.label} />}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
        <span className="text-brown-600">{total} {total === 1 ? def.label.toLowerCase() : def.plural.toLowerCase()} · page {page} of {pages} · {PAGE_SIZE} per page</span>
        <span className="flex gap-2">
          {page > 1 ? <Button asChild variant="ghost" size="sm"><Link href={href(def.key, params, { page: page - 1 })} rel="prev">Previous</Link></Button> : <Button variant="ghost" size="sm" disabled>Previous</Button>}
          {page < pages ? <Button asChild variant="ghost" size="sm"><Link href={href(def.key, params, { page: page + 1 })} rel="next">Next</Link></Button> : <Button variant="ghost" size="sm" disabled>Next</Button>}
        </span>
      </nav>
    </>
  );
}

export function NewButton({ def }: { def: EntityDef }) {
  return (
    <Button asChild size="sm"><Link href={`/admin/${def.key}/new`}><Plus size={16} aria-hidden />New {def.label.toLowerCase()}</Link></Button>
  );
}
