import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { db } from "@/lib/db";
import { listNotifications } from "@/server/cms/notifications";
import { isPushConfigured } from "@/server/push/sender";
import { requireAdmin } from "@/server/session";

export const metadata: Metadata = { title: "Notifications · CMS" };
export const dynamic = "force-dynamic";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const fmt = (d: Date | null) => (d ? `${d.toISOString().slice(0, 16).replace("T", " ")} UTC` : "-");
const TONE = { draft: "neutral", scheduled: "info", sent: "success" } as const;

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireAdmin("notification.send");
  const status = one((await searchParams).status);
  const [list, total, guests] = await Promise.all([
    listNotifications({ id: user.id, role: user.role }, { status }),
    db.pushSubscription.count(),
    db.pushSubscription.count({ where: { userId: null } }),
  ]);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold text-brown">Notifications</h1>
        <Button asChild size="sm"><Link href="/admin/notifications/new"><Plus size={16} aria-hidden />New notification</Link></Button>
      </div>
      {!isPushConfigured() && (
        <p role="alert" className="mb-4 rounded-xl border border-amber bg-amber/20 px-4 py-3 text-sm font-semibold text-brown">
          Push is not configured (VAPID keys are missing). You can write and schedule announcements, but nothing can be delivered and nothing is marked as sent until keys are set.
        </p>
      )}
      <p className="mb-4 text-sm text-brown-600">Current push subscriptions: {total} ({guests} guests, {total - guests} signed-in). Announcements go to everyone in the chosen audience.</p>
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2 text-sm">
        {["", "draft", "scheduled", "sent"].map((s) => (
          <Link key={s} href={s ? `/admin/notifications?status=${s}` : "/admin/notifications"} aria-current={status === s ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-xl border px-4 font-semibold ${status === s ? "border-brown bg-brown text-amber-soft" : "border-cream-400"}`}>{s ? s[0].toUpperCase() + s.slice(1) : "All"}</Link>
        ))}
      </nav>
      {!list.ok ? <ErrorState title="Could not load notifications" hint="Reload the page." /> : list.rows.length === 0 ? (
        <EmptyState title="No notifications yet" hint="Create an announcement to send or schedule." />
      ) : (
        <Table>
          <thead><tr><Th>Title</Th><Th>Status</Th><Th>Audience</Th><Th>Scheduled</Th><Th>Sent</Th><Th>Delivered / failed</Th></tr></thead>
          <tbody>
            {list.rows.map((n) => (
              <tr key={n.id}>
                <Td><Link href={`/admin/notifications/${n.id}`} className="font-semibold text-brown-500 underline" lang="ml">{n.titleMl}</Link></Td>
                <Td><Badge tone={TONE[n.status]}>{n.status}</Badge></Td>
                <Td>{n.audience.replace("_", " ")}</Td>
                <Td>{fmt(n.scheduledAt)}</Td>
                <Td>{fmt(n.sentAt)}</Td>
                <Td>{n.sentAt ? `${n.deliveredCount} / ${n.failedCount}` : "-"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
