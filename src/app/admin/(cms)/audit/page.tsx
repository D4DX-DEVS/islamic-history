import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { requireAdmin } from "@/server/session";
import { listAudit } from "@/server/cms/audit";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pager } from "@/components/admin/dash/pager";
import { JsonView } from "@/components/admin/dash/json-view";
import { fmtDateTime, qs } from "@/components/admin/dash/format";

export const metadata: Metadata = { title: "Audit log" };
export const dynamic = "force-dynamic";

type SP = { actor?: string; action?: string; entity?: string; from?: string; to?: string; page?: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireAdmin("audit.view");
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const r = await listAudit({ id: user.id, role: user.role }, { ...sp, page });
  if (!r.ok) return <ErrorState title="Could not load the audit log" hint={r.error} />;
  const filters = { actor: sp.actor, action: sp.action, entity: sp.entity, from: sp.from, to: sp.to };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold text-brown">Audit log</h1>
        <a href={`/admin/audit/export${qs(filters)}`} className="inline-flex min-h-11 items-center rounded-xl border-2 border-brown bg-brown px-4 text-sm font-bold text-amber-soft hover:bg-brown-900">Export CSV (current filter, max 5,000 rows)</a>
      </div>
      <Form action="/admin/audit" aria-label="Filter audit log" className="mb-4 grid gap-3 rounded-card border border-cream-300 bg-cream-50 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <label className="text-sm font-semibold">Actor<Select key={sp.actor ?? ""} name="actor" defaultValue={sp.actor ?? ""}><option value="">Anyone</option>{r.actors.map((a) => <option key={a.id} value={a.id}>{a.name || a.email}</option>)}</Select></label>
        <label className="text-sm font-semibold">Action starts with<Input key={sp.action ?? ""} name="action" defaultValue={sp.action ?? ""} maxLength={80} placeholder="article." /></label>
        <label className="text-sm font-semibold">Entity<Select key={sp.entity ?? ""} name="entity" defaultValue={sp.entity ?? ""}><option value="">Any</option>{r.entities.map((e) => <option key={e} value={e}>{e}</option>)}</Select></label>
        <label className="text-sm font-semibold">From<Input key={sp.from ?? ""} type="date" name="from" defaultValue={sp.from ?? ""} /></label>
        <label className="text-sm font-semibold">To<Input key={sp.to ?? ""} type="date" name="to" defaultValue={sp.to ?? ""} /></label>
        <div className="flex items-end gap-2"><Button type="submit" size="sm">Filter</Button><Link href="/admin/audit" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold underline">Reset</Link></div>
      </Form>
      {r.rows.length === 0 ? <EmptyState title="No audit entries match" /> : (
        <Table>
          <thead><tr><Th>Time (IST)</Th><Th>Actor</Th><Th>Action</Th><Th>Entity</Th><Th>Detail</Th></tr></thead>
          <tbody>
            {r.rows.map((a) => (
              <tr key={a.id}>
                <Td className="whitespace-nowrap">{fmtDateTime(a.createdAt)}</Td>
                <Td>{a.actor?.name || a.actor?.email || "System"}</Td>
                <Td>{a.action}</Td>
                <Td>{a.entity}{a.entityId ? <span className="block text-xs text-brown-600">{a.entityId}</span> : null}</Td>
                <Td><JsonView value={a.detail} /></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pager base="/admin/audit" params={filters} page={r.page} pages={r.pages} total={r.total} />
    </>
  );
}
