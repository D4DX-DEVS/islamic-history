import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { NotificationForm } from "@/components/notifications/admin-notification-form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/states";
import { getNotification, listArticleOptions } from "@/server/cms/notifications";
import { isPushConfigured } from "@/server/push/sender";
import { requireAdmin } from "@/server/session";

export const metadata: Metadata = { title: "Notification · CMS" };
export const dynamic = "force-dynamic";

const dt = (d: Date | null) => (d ? d.toISOString().slice(0, 16) : "");

export default async function NotificationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireAdmin("notification.send");
  const actor = { id: user.id, role: user.role };
  const [r, opts] = await Promise.all([getNotification(actor, id), listArticleOptions(actor)]);
  if (!r.ok && r.code === "NOT_FOUND") notFound();
  if (!r.ok || !opts.ok) return <ErrorState title="Could not load this notification" hint="Reload the page, or go back to the list." />;
  const n = r.row;
  const sent = n.status === "sent";
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/admin/notifications" className="text-brown-500 underline">Notifications</Link> / <span lang="ml">{n.titleMl}</span></p>
      <h1 className="mb-4 flex flex-wrap items-center gap-3 text-[28px] font-bold text-brown">
        {sent ? "Notification" : "Edit notification"}
        <Badge tone={n.status === "sent" ? "success" : n.status === "scheduled" ? "info" : "neutral"}>{n.status}</Badge>
      </h1>
      {sent && (
        <Card className="mb-4 p-5">
          <h2 className="mb-2 text-lg font-bold text-brown">Delivery summary</h2>
          <p className="text-sm">Sent {dt(n.sentAt).replace("T", " ")} UTC. Delivered to <strong>{n.deliveredCount}</strong> device(s); <strong>{n.failedCount}</strong> failed. Devices the push service reports as gone are removed automatically. It cannot be sent again or edited.</p>
        </Card>
      )}
      {!sent && !isPushConfigured() && <p role="alert" className="mb-4 rounded-xl border border-amber bg-amber/20 px-4 py-3 text-sm font-semibold text-brown">Push is not configured (VAPID keys missing): Send now is disabled and scheduled notifications will not go out.</p>}
      <Card className="p-6">
        <NotificationForm
          id={id} label={n.titleEn || n.titleMl} readOnly={sent} canSend vapidReady={isPushConfigured()} articles={opts.options}
          initial={{ titleMl: n.titleMl, titleEn: n.titleEn ?? "", bodyMl: n.bodyMl, bodyEn: n.bodyEn ?? "", audience: n.audience, articleId: n.articleId ?? "", scheduledAt: dt(n.scheduledAt) }}
        />
      </Card>
    </>
  );
}
