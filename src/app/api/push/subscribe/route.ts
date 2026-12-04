import { NextResponse } from "next/server";
import { clientIp } from "@/server/client-ip";
import { rateLimit } from "@/server/rate-limit";
import { removeSubscription, updatePrefs, upsertSubscription, type SubResult } from "@/server/push/subscription";
import { getCurrentUser } from "@/server/session";

export const dynamic = "force-dynamic";

const status = { INVALID: 400, FORBIDDEN: 403, NOT_FOUND: 404 } as const;
const reply = (r: SubResult) => (r.ok ? NextResponse.json(r) : NextResponse.json({ ok: false, code: r.code }, { status: status[r.code] }));

async function handle(req: Request, fn: (body: unknown, userId: string | null) => Promise<SubResult>) {
  const ip = clientIp(req.headers);
  if (!rateLimit(`push:${ip}`, 30, 60_000)) return NextResponse.json({ ok: false, code: "RATE_LIMITED" }, { status: 429 });
  let body: unknown;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, code: "INVALID" }, { status: 400 }); }
  const user = await getCurrentUser().catch(() => null);
  return reply(await fn(body, user?.id ?? null));
}

export const POST = (req: Request) => handle(req, (b, u) => upsertSubscription(b, u));
export const PATCH = (req: Request) => handle(req, (b, u) => updatePrefs(b, u));
export const DELETE = (req: Request) => handle(req, (b, u) => removeSubscription(b, u));
