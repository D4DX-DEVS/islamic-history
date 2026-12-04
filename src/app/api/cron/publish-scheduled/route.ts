import { NextResponse } from "next/server";
import { publishDueArticles } from "@/server/article-workflow";
import { promoteDueNotifications } from "@/server/push/announce";
import { isCronAuthorized } from "@/server/push/cron-auth";
import { createWebPushSender, isPushConfigured } from "@/server/push/sender";

export const dynamic = "force-dynamic";

async function run(req: Request) {
  if (!isCronAuthorized(req.headers.get("authorization"))) return NextResponse.json({ ok: false }, { status: 401 });
  const now = new Date();
  const articlesPublished = await publishDueArticles(now);
  if (!isPushConfigured()) return NextResponse.json({ ok: true, articlesPublished, notificationsSent: 0, notificationsSkipped: "VAPID not configured" });
  const n = await promoteDueNotifications(now, createWebPushSender());
  return NextResponse.json({ ok: true, articlesPublished, notificationsSent: n.sent, delivered: n.delivered, failed: n.failed });
}
export const GET = run;
export const POST = run;
