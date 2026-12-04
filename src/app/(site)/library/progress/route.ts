import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/server/session";
import { rateLimit } from "@/server/rate-limit";
import { progressSchema } from "@/server/library/schemas";
import { saveProgress } from "@/server/library/progress";

// sendBeacon target for the reader's pagehide flush (server actions cannot be used while the page unloads).
// Same-origin only (Origin must match Host), body is JSON sent as text/plain, validated with Zod, monotonic on the server.
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (origin) {
    let originHost: string | null = null;
    try { originHost = new URL(origin).host; } catch { /* invalid or "null" Origin */ }
    if (!originHost || originHost !== req.headers.get("host")) return new NextResponse(null, { status: 403 });
  }
  const text = await req.text();
  if (text.length > 1000) return new NextResponse(null, { status: 413 });
  const u = await getCurrentUser();
  if (!u) return new NextResponse(null, { status: 401 });
  if (!rateLimit(`lib:progress:${u.id}`, 40, 60_000)) return new NextResponse(null, { status: 429 });
  let json: unknown;
  try { json = JSON.parse(text); } catch { return new NextResponse(null, { status: 400 }); }
  const p = progressSchema.safeParse(json);
  if (!p.success) return new NextResponse(null, { status: 400 });
  const r = await saveProgress(u.id, p.data.slug, p.data.percent);
  return new NextResponse(null, { status: r.ok ? 204 : 404 });
}
