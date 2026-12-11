import { db } from "@/lib/db";
import type { AdminRole } from "@prisma/client";
import { can } from "@/lib/rbac";

export type HeaderAlert = { key: string; label: string; count: number; href: string };

/**
 * Work waiting for the signed-in CMS user, shown under the top-bar bell. Counts only (three cheap count queries),
 * filtered by role the same way the dashboard is: article queues for everyone, error reports only with report.manage.
 */
export async function getHeaderAlerts(role: AdminRole): Promise<HeaderAlert[]> {
  const [review, ready, reports] = await Promise.all([
    db.article.count({ where: { status: "IN_REVIEW" } }),
    db.article.count({ where: { status: "APPROVED" } }),
    can(role, "report.manage") ? db.feedback.count({ where: { status: "NEW" } }) : Promise.resolve(null),
  ]);
  const alerts: HeaderAlert[] = [
    { key: "review", label: "Articles waiting for review", count: review, href: "/admin/articles?status=IN_REVIEW" },
    { key: "ready", label: "Approved articles ready to publish", count: ready, href: "/admin/articles?status=APPROVED" },
  ];
  if (reports !== null) alerts.push({ key: "reports", label: "New error reports", count: reports, href: "/admin/reports" });
  return alerts;
}
