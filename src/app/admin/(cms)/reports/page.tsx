import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { requireAdmin } from "@/server/session";
import { getReport, listReports, REPORT_KINDS, REPORT_STATUSES } from "@/server/cms/reports";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Pager } from "@/components/admin/dash/pager";
import { ReportPanel } from "@/components/admin/dash/report-panel";
import { Panel } from "@/components/admin/dash/stat-card";
import { JsonView } from "@/components/admin/dash/json-view";
import { fmtDateTime, KIND_LABEL, qs, REPORT_STATUS_LABEL } from "@/components/admin/dash/format";

export const metadata: Metadata = { title: "Error reports" };
export const dynamic = "force-dynamic";

type SP = { status?: string; kind?: string; article?: string; q?: string; page?: string; id?: string };
const TONE = { NEW: "amber", ASSIGNED: "info", IN_PROGRESS: "info", FIXED: "success", CLOSED: "neutral" } as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireAdmin("report.manage");
  const actor = { id: user.id, role: user.role };
  const sp = await searchParams;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const list = await listReports(actor, { status: sp.status, kind: sp.kind, article: sp.article, q: sp.q, page });
  const detail = sp.id ? await getReport(actor, sp.id) : null;
  if (!list.ok) return <ErrorState title="Could not load reports" hint={list.error} />;
  const keep = { status: sp.status, kind: sp.kind, article: sp.article, q: sp.q, page: sp.page };

  return (
    <>
      <h1 className="mb-4 text-[28px] font-bold text-brown">Error reports</h1>
      <Form action="/admin/reports" className="mb-4 grid gap-3 rounded-card border border-cream-300 bg-cream-50 p-4 sm:grid-cols-2 lg:grid-cols-5" aria-label="Filter reports">
        <label className="text-sm font-semibold">Search<Input key={sp.q ?? ""} name="q" defaultValue={sp.q ?? ""} maxLength={100} placeholder="Comment, text, name" /></label>
        <label className="text-sm font-semibold">Status<Select key={sp.status ?? ""} name="status" defaultValue={sp.status ?? ""}><option value="">All</option>{REPORT_STATUSES.map((s) => <option key={s} value={s}>{REPORT_STATUS_LABEL[s]}</option>)}</Select></label>
        <label className="text-sm font-semibold">Kind<Select key={sp.kind ?? ""} name="kind" defaultValue={sp.kind ?? ""}><option value="">All</option>{REPORT_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}</Select></label>
        <label className="text-sm font-semibold">Article<Select key={sp.article ?? ""} name="article" defaultValue={sp.article ?? ""}><option value="">All</option>{list.articleSlugs.map((s) => <option key={s} value={s}>{s}</option>)}</Select></label>
        <div className="flex items-end gap-2"><Button type="submit" size="sm">Filter</Button><Link href="/admin/reports" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold underline">Reset</Link></div>
      </Form>

      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div>
          {list.rows.length === 0 ? <EmptyState title="No reports found" hint="Reader error reports and messages appear here." /> : (
            <Table>
              <thead><tr><Th>Received</Th><Th>Kind</Th><Th>Report</Th><Th>Status</Th></tr></thead>
              <tbody>
                {list.rows.map((r) => (
                  <tr key={r.id} className={r.id === sp.id ? "bg-cream-100" : undefined}>
                    <Td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</Td>
                    <Td>{KIND_LABEL[r.kind]}</Td>
                    <Td><Link className="inline-flex min-h-11 items-center underline" href={`/admin/reports${qs({ ...keep, id: r.id })}`}>{r.comment.slice(0, 80)}{r.comment.length > 80 ? "..." : ""}</Link></Td>
                    <Td><Badge tone={TONE[r.status]}>{REPORT_STATUS_LABEL[r.status]}</Badge></Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          <Pager base="/admin/reports" params={{ ...keep, page: undefined, id: sp.id }} page={list.page} pages={list.pages} total={list.total} />
        </div>

        <aside aria-label="Report detail">
          {!sp.id ? <Panel title="Report detail"><p className="text-sm text-brown-600">Select a report to see its details.</p></Panel>
            : !detail || !detail.ok ? <ErrorState title="Report not found" hint="It may have been removed." />
            : (
              <Panel title={KIND_LABEL[detail.report.kind]}>
                <dl className="mb-4 space-y-2 text-sm">
                  <div><dt className="font-semibold">Received</dt><dd>{fmtDateTime(detail.report.createdAt)}</dd></div>
                  {detail.report.selectedText && <div><dt className="font-semibold">Selected text</dt><dd><blockquote className="rounded-lg border-l-4 border-amber bg-cream-100 p-2">{detail.report.selectedText}</blockquote></dd></div>}
                  <div><dt className="font-semibold">Comment</dt><dd className="whitespace-pre-wrap">{detail.report.comment}</dd></div>
                  <div><dt className="font-semibold">Contact</dt><dd>{detail.report.contactName || detail.report.user?.name || "Anonymous"}{detail.report.contactEmail ? ` - ${detail.report.contactEmail}` : ""}</dd></div>
                  {detail.report.article && (
                    <div><dt className="font-semibold">Article</dt><dd className="flex flex-wrap gap-3">
                      <span>{detail.report.article.translations[0]?.title ?? detail.report.article.slug}</span>
                      <Link className="underline" href={`/articles/${detail.report.article.slug}`} target="_blank" rel="noopener">Public page</Link>
                      <Link className="underline" href={`/admin/articles/${detail.report.article.id}`}>Open in editor</Link>
                    </dd></div>
                  )}
                </dl>
                <ReportPanel id={detail.report.id} status={detail.report.status} assigneeId={detail.report.assigneeId} nextStatuses={detail.nextStatuses}
                  users={detail.users.map((u) => ({ id: u.id, label: `${u.name || u.email} (${u.adminRole})` }))} />
                <h3 className="mb-2 mt-6 font-bold text-brown">Timeline</h3>
                {detail.timeline.length === 0 ? <p className="text-sm text-brown-600">No changes yet.</p> : (
                  <ol className="space-y-2 text-sm">
                    {detail.timeline.map((t) => {
                      const d = (t.detail ?? {}) as { note?: string; from?: string; to?: string };
                      return (
                        <li key={t.id} className="rounded-lg bg-cream-100 p-2">
                          <b>{t.actor?.name || t.actor?.email || "System"}</b> - {t.action} <span className="text-xs text-brown-600">{fmtDateTime(t.createdAt)}</span>
                          {d.note && <p className="mt-1 whitespace-pre-wrap">{d.note}</p>}
                          {!d.note && <JsonView value={t.detail} />}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </Panel>
            )}
        </aside>
      </div>
    </>
  );
}
