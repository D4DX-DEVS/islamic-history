import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/server/push/cron-auth";
import { createWebPushSender, isPushConfigured } from "@/server/push/sender";
import { runDueNotifications } from "@/server/push/scheduler";

export const dynamic = "force-dynamic";

async function run(req: Request) {
  if (!isCronAuthorized(req.headers.get("authorization"))) return NextResponse.json({ ok: false }, { status: 401 });
  if (!isPushConfigured()) return NextResponse.json({ ok: true, skipped: "VAPID not configured" });
  const summary = await runDueNotifications(new Date(), { sender: createWebPushSender() });
  return NextResponse.json({ ok: true, ...summary });
}
export const GET = run; // Vercel Cron issues GET
export const POST = run;
