import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/session";
import { getDashboard, type ArticleChip } from "@/server/cms/dashboard";
import { can } from "@/lib/rbac";
import { A } from "@/i18n/strings-admin";
import { Muted, Panel, StatCard } from "@/components/admin/dash/stat-card";
import { WorkflowBoard } from "@/components/admin/dash/workflow-board";
import { fmtDateTime, fmtInr, fmtNum, KIND_LABEL } from "@/components/admin/dash/format";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

function ArticleList({ items, empty }: { items: ArticleChip[]; empty: string }) {
  if (items.length === 0) return <Muted>{empty}</Muted>;
  return (
    <ul className="space-y-1.5">
      {items.map((a) => (
        <li key={a.id}><Link href={`/admin/articles/${a.id}`} className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 text-sm hover:bg-cream-200"><span>{a.title}</span><span className="text-xs text-brown-600">{fmtDateTime(a.updatedAt)}</span></Link></li>
      ))}
    </ul>
  );
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const sp = await searchParams;
  const user = await requireAdmin();
  const d = await getDashboard({ id: user.id, role: user.role });
  const analytics = can(user.role, "analytics.view");
  const queues = {
    pending: <Panel key="pending" title="Pending reviews" action={<Link className="text-sm font-semibold text-brown-500 underline" href="/admin/articles?status=IN_REVIEW">All</Link>}><ArticleList items={d.pending} empty="Nothing is waiting for review." /></Panel>,
    ready: <Panel key="ready" title="Ready to publish" action={<Link className="text-sm font-semibold text-brown-500 underline" href="/admin/articles?status=APPROVED">All</Link>}><ArticleList items={d.ready} empty="No approved articles are waiting." /></Panel>,
  };

  return (
    <>
      <h1 className="mb-4 text-[28px] font-bold text-brown">Dashboard</h1>
      {sp.denied === "1" && (
        <p role="alert" className="mb-4 rounded-xl border border-amber bg-amber/20 px-4 py-3 text-sm font-semibold text-brown">{A.en.shell.denied}</p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {analytics && d.users !== null && <StatCard label="Registered users" value={fmtNum(d.users)} note={`${fmtNum(d.usersMonth ?? 0)} new this month`} />}
        {analytics && d.attemptsMonth !== null && <StatCard label="Quiz attempts this month" value={fmtNum(d.attemptsMonth)} />}
        <StatCard label="Published articles" value={fmtNum(d.publishedCount)} />
        <StatCard label="Awaiting review" value={fmtNum(d.reviewCount)} note="Articles in review" />
      </div>

      <h2 className="mb-2 text-lg font-bold text-brown">Editorial workflow</h2>
      <div className="mb-6"><WorkflowBoard cols={d.board} /></div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2">
        {d.order.map((k) => queues[k])}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {d.reportQueue && (
          <Panel title="New error reports" action={<Link className="text-sm font-semibold text-brown-500 underline" href="/admin/reports">Open queue ({d.reportQueue.newCount})</Link>}>
            {d.reportQueue.items.length === 0 ? <Muted>No new reports.</Muted> : (
              <ul className="space-y-1.5">
                {d.reportQueue.items.map((r) => (
                  <li key={r.id}><Link href={`/admin/reports?id=${r.id}`} className="block min-h-11 rounded-lg px-2 py-1.5 text-sm hover:bg-cream-200"><b>{KIND_LABEL[r.kind]}</b> - {r.comment.slice(0, 90)}{r.comment.length > 90 ? "..." : ""} <span className="text-xs text-brown-600">({fmtDateTime(r.createdAt)})</span></Link></li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        {d.activity && (
          <Panel title="Recent activity" action={<Link className="text-sm font-semibold text-brown-500 underline" href="/admin/audit">Audit log</Link>}>
            {d.activity.length === 0 ? <Muted>No activity recorded yet.</Muted> : (
              <ul className="space-y-1.5 text-sm">
                {d.activity.map((a) => (
                  <li key={a.id}><b>{a.actor?.name || a.actor?.email || "System"}</b> - {a.action} <span className="text-brown-600">on {a.entity}</span> <span className="text-xs text-brown-600">{fmtDateTime(a.createdAt)}</span></li>
                ))}
              </ul>
            )}
          </Panel>
        )}
        {analytics && d.noResults && (
          <Panel title="Searches with no results (30 days)">
            {d.noResults.length === 0 ? <Muted>No empty searches in the last 30 days.</Muted> : (
              <ul className="space-y-1 text-sm">{d.noResults.map((n) => <li key={n.query} className="flex justify-between gap-3"><span>{n.query}</span><b>{n.count}</b></li>)}</ul>
            )}
          </Panel>
        )}
        {analytics && d.helpful && (
          <Panel title="Most helpful articles">
            {d.helpful.length === 0 ? <Muted>No ratings yet.</Muted> : (
              <ul className="space-y-1 text-sm">{d.helpful.map((h) => <li key={h.id} className="flex justify-between gap-3"><Link className="underline" href={`/admin/articles/${h.id}`}>{h.title}</Link><b>{h.helpful}</b></li>)}</ul>
            )}
          </Panel>
        )}
        {analytics && d.mostRead && (
          <Panel title="Most-read articles (30 days)">
            {d.mostRead.length === 0 ? <Muted>No reads recorded yet.</Muted> : (
              <ul className="space-y-1 text-sm">{d.mostRead.map((m) => <li key={m.id} className="flex justify-between gap-3"><Link className="underline" href={`/admin/articles/${m.id}`}>{m.title}</Link><b>{m.reads}</b></li>)}</ul>
            )}
            <p className="mt-3 text-xs text-brown-600">Counts signed-in readers only (guests are not tracked) and respects each user&apos;s analytics opt-out.</p>
          </Panel>
        )}
        {analytics && d.donationsInr !== null && (
          <>
            <Panel title="Donations"><p className="text-[26px] font-bold text-brown">{fmtInr(d.donationsInr)}</p><Muted>Sum of paid donations.{d.donationsInr === 0 ? " None recorded yet." : ""}</Muted></Panel>
            <Panel title="Offline downloads"><Muted>Not tracked yet.</Muted></Panel>
          </>
        )}
      </div>
    </>
  );
}
