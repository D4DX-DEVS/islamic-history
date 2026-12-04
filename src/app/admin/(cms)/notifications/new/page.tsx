import type { Metadata } from "next";
import Link from "next/link";
import { NotificationForm } from "@/components/notifications/admin-notification-form";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/states";
import { listArticleOptions } from "@/server/cms/notifications";
import { isPushConfigured } from "@/server/push/sender";
import { requireAdmin } from "@/server/session";

export const metadata: Metadata = { title: "New notification · CMS" };
export const dynamic = "force-dynamic";

export default async function NewNotificationPage() {
  const user = await requireAdmin("notification.send");
  const opts = await listArticleOptions({ id: user.id, role: user.role });
  return (
    <>
      <p className="mb-1 text-sm"><Link href="/admin/notifications" className="text-brown-500 underline">Notifications</Link> / New</p>
      <h1 className="mb-4 text-[28px] font-bold text-brown">New notification</h1>
      {!opts.ok ? <ErrorState title="Could not open the form" /> : (
        <Card className="p-6">
          <p className="mb-4 text-sm text-brown-600">Create it first, then open it to Send now. Set a schedule time to have the cron job send it later.</p>
          <NotificationForm initial={{ audience: "all" }} articles={opts.options} readOnly={false} canSend vapidReady={isPushConfigured()} />
        </Card>
      )}
    </>
  );
}
