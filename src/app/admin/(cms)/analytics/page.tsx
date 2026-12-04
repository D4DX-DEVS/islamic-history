import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/session";
import { getAnalytics, parseRange, sum, type RangeDays } from "@/server/cms/dashboard";
import { BarChart } from "@/components/admin/dash/bar-chart";
import { Muted, Panel } from "@/components/admin/dash/stat-card";
import { fmtNum, KIND_LABEL } from "@/components/admin/dash/format";

export const metadata: Metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const user = await requireAdmin("analytics.view");
  const range = parseRange((await searchParams).range);
  const a = await getAnalytics({ id: user.id, role: user.role }, range);
  if (!a.ok) return null;
  const tab = (r: RangeDays) => `inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold border ${r === range ? "border-brown bg-brown text-cream" : "border-cream-400 hover:bg-cream-200"}`;
  const noRes = sum(a.noResultSeries), total = sum(a.searches);

  return (
    <>
      <h1 className="mb-2 text-[28px] font-bold text-brown">Analytics</h1>
      <p className="mb-4 text-sm text-brown-600">Aggregate counts only; no individual reader data is shown. Days are in IST.</p>
      <nav aria-label="Date range" className="mb-6 flex flex-wrap gap-2">
        {([7, 30, 90] as RangeDays[]).map((r) => <Link key={r} href={`/admin/analytics?range=${r}`} className={tab(r)} aria-current={r === range ? "page" : undefined}>Last {r} days</Link>)}
      </nav>
      <div className="grid gap-4 lg:grid-cols-2">
        <BarChart title="New registrations" unit="users" data={a.newUsers} />
        <BarChart title="Quiz attempts" unit="attempts" data={a.quizAttempts} />
        <BarChart title="Searches" unit="searches" data={a.searches} />
        <BarChart title="Searches with no results" unit="searches" data={a.noResultSeries} />
        <BarChart title="Reader reports received" unit="reports" data={a.reports} />
        <BarChart title="Paid donations" unit="INR" prefix={"₹"} data={a.donations} />
      </div>
      <p className="mt-2 text-sm text-brown-600">{total === 0 ? "No searches in this period." : `${fmtNum(noRes)} of ${fmtNum(total)} searches (${Math.round((noRes / total) * 100)}%) found nothing.`}</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Top searches with no results">
          {a.topNoResults.length === 0 ? <Muted>None in this period.</Muted> : (
            <table className="w-full text-left text-sm"><caption className="sr-only">Searches with no results</caption><thead><tr><th scope="col" className="py-1">Query</th><th scope="col" className="py-1 text-right">Count</th></tr></thead>
              <tbody>{a.topNoResults.map((n) => <tr key={n.query}><td className="border-t border-cream-300/60 py-1">{n.query}</td><td className="border-t border-cream-300/60 py-1 text-right">{n.count}</td></tr>)}</tbody></table>
          )}
        </Panel>
        <Panel title="Most helpful articles (all time)">
          {a.helpful.length === 0 ? <Muted>No ratings yet.</Muted> : (
            <table className="w-full text-left text-sm"><caption className="sr-only">Articles by helpful votes</caption><thead><tr><th scope="col" className="py-1">Article</th><th scope="col" className="py-1 text-right">Helpful votes</th></tr></thead>
              <tbody>{a.helpful.map((h) => <tr key={h.id}><td className="border-t border-cream-300/60 py-1">{h.title}</td><td className="border-t border-cream-300/60 py-1 text-right">{h.helpful}</td></tr>)}</tbody></table>
          )}
          <p className="mt-3 text-xs text-brown-600">Ratings overall: {a.ratings.helpful} helpful, {a.ratings.notHelpful} not helpful. Ratings are not dated, so they ignore the range.</p>
        </Panel>
        <Panel title="Reports by kind">
          {a.reportsByKind.length === 0 ? <Muted>No reports in this period.</Muted> : (
            <table className="w-full text-left text-sm"><caption className="sr-only">Reports by kind</caption><thead><tr><th scope="col" className="py-1">Kind</th><th scope="col" className="py-1 text-right">Count</th></tr></thead>
              <tbody>{a.reportsByKind.map((r) => <tr key={r.kind}><td className="border-t border-cream-300/60 py-1">{KIND_LABEL[r.kind]}</td><td className="border-t border-cream-300/60 py-1 text-right">{r.count}</td></tr>)}</tbody></table>
          )}
        </Panel>
        <Panel title="Not tracked yet">
          <Muted>Most-read articles and offline downloads are not recorded yet (Step 8), so no numbers are shown for them.</Muted>
        </Panel>
      </div>
    </>
  );
}
