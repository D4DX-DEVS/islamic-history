import { NextResponse } from "next/server";
import { getAdminActor } from "@/server/session";
import { ingestUpload } from "@/server/cms/media";
import { MAX_BYTES } from "@/lib/media-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_REQUEST = MAX_BYTES.VIDEO + 2 * 1024 * 1024; // largest file + form fields
const json = (body: object, status: number) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** CSRF: this endpoint is only callable from our own pages. A cross-site form post always carries a foreign (or "null") Origin. */
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ ok: false, code: "CSRF", error: "Cross-origin request refused." }, 403);
  const actor = await getAdminActor("media.manage");
  if (!actor) return json({ ok: false, code: "FORBIDDEN", error: "You do not have permission to upload media (or your session expired)." }, 403);
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data")) return json({ ok: false, code: "BAD_REQUEST", error: "Expected a multipart upload." }, 415);
  // Decide on size BEFORE formData() buffers the body: a missing/invalid length is refused (411), an oversized one too (413).
  const rawLen = req.headers.get("content-length");
  const len = rawLen !== null && /^\d+$/.test(rawLen.trim()) ? Number(rawLen) : NaN;
  if (!Number.isFinite(len) || len <= 0) return json({ ok: false, code: "LENGTH_REQUIRED", error: "Content-Length is required." }, 411);
  if (len > MAX_REQUEST) return json({ ok: false, code: "TOO_LARGE", error: "Upload too large." }, 413);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ ok: false, code: "BAD_REQUEST", error: "Could not read the upload." }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ ok: false, code: "VALIDATION", error: "Choose a file to upload." }, 400);
  if (file.size > MAX_REQUEST) return json({ ok: false, code: "TOO_LARGE", error: "Upload too large." }, 413);
  const str = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : "");
  const meta = { captionMl: str("captionMl"), captionEn: str("captionEn"), credit: str("credit"), licence: str("licence"), acknowledged: str("acknowledged") === "true" };

  try {
    const r = await ingestUpload(actor, { bytes: Buffer.from(await file.arrayBuffer()), meta });
    const status = r.ok ? 201 : r.code === "FORBIDDEN" ? 403 : r.code === "TOO_LARGE" ? 413 : r.code === "UNSUPPORTED" ? 415 : 400;
    return json(r, status);
  } catch (e) {
    console.error("media upload failed", e);
    return json({ ok: false, code: "SERVER", error: "Upload failed. Please try again." }, 500);
  }
}
