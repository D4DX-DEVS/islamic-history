import "server-only";
import { randomBytes } from "node:crypto";
import type { MediaKind, Prisma } from "@prisma/client";
import sharp from "sharp";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { IMAGE_MAX_PX, keyFromUrl, MAX_BYTES, mediaUrlFor, sniffMedia, THUMB_PX } from "@/lib/media-types";
import { mediaMetaSchema, uploadMetaSchema } from "@/components/admin/media/schema";
import { getStorage } from "../storage";
import { cmsFail, writeAudit, type CmsActor, type CmsResult } from "./guard";

// Media library core (FR-95, FRD §9 licensing). Bytes decide the type; images are re-encoded (EXIF/GPS stripped) and resized.
const PAGE_SIZE = 20;
const deny = (a: CmsActor) => (can(a.role, "media.manage") ? null : cmsFail("FORBIDDEN", "You do not have permission to manage media."));
const thumbKey = (key: string) => key.replace(/\.[a-z0-9]+$/, "-t.webp");

export type MediaRow = {
  id: string; kind: MediaKind; url: string; thumbUrl: string | null; mimeType: string | null; sizeBytes: number | null;
  captionMl: string | null; captionEn: string | null; credit: string | null; licence: string | null; createdAt: Date;
};
const toRow = (m: Prisma.MediaGetPayload<object>): MediaRow => ({
  id: m.id, kind: m.kind, url: m.url, thumbUrl: m.kind === "IMAGE" ? m.url.replace(/\.[a-z0-9]+$/, "-t.webp") : null, mimeType: m.mimeType, sizeBytes: m.sizeBytes,
  captionMl: m.captionMl, captionEn: m.captionEn, credit: m.credit, licence: m.licence, createdAt: m.createdAt,
});

export async function listMedia(p: { q?: string; kind?: string; page?: number }) {
  const q = p.q?.trim();
  const where: Prisma.MediaWhereInput = {
    ...(p.kind === "IMAGE" || p.kind === "AUDIO" || p.kind === "VIDEO" ? { kind: p.kind } : {}),
    ...(q ? { OR: ["captionMl", "captionEn", "credit", "licence"].map((f) => ({ [f]: { contains: q, mode: "insensitive" as const } })) } : {}),
  };
  const page = Math.max(1, p.page ?? 1);
  const [total, rows] = await Promise.all([db.media.count({ where }), db.media.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE })]);
  return { items: rows.map(toRow), total, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

async function processImage(buf: Buffer, mime: string): Promise<{ main: Buffer; thumb: Buffer }> {
  // rotate() applies EXIF orientation, then output re-encoding drops all metadata (EXIF, GPS, XMP) - sharp keeps none by default.
  const base = () => sharp(buf, { animated: mime === "image/gif", limitInputPixels: 60_000_000 }).rotate().resize({ width: IMAGE_MAX_PX, height: IMAGE_MAX_PX, fit: "inside", withoutEnlargement: true });
  const main = mime === "image/jpeg" ? await base().jpeg({ quality: 82, mozjpeg: true }).toBuffer() : mime === "image/png" ? await base().png({ compressionLevel: 9 }).toBuffer() : mime === "image/webp" ? await base().webp({ quality: 82 }).toBuffer() : await base().gif().toBuffer();
  const thumb = await sharp(buf, { limitInputPixels: 60_000_000 }).rotate().resize({ width: THUMB_PX, height: THUMB_PX, fit: "inside", withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
  return { main, thumb };
}

/** Validates, sniffs, processes and stores an uploaded file, then records it. `meta` is the raw (untrusted) form metadata. */
export async function ingestUpload(actor: CmsActor, input: { bytes: Buffer; meta: unknown }): Promise<CmsResult<{ media: MediaRow; note?: string }>> {
  const d = deny(actor);
  if (d) return d;
  const sniff = sniffMedia(input.bytes);
  if (!sniff) return cmsFail("UNSUPPORTED", "Unsupported file type. Allowed: JPEG, PNG, WebP, GIF images; MP3, M4A, OGG, WAV audio; MP4, WebM video. SVG and other formats are rejected.");
  if (input.bytes.length > MAX_BYTES[sniff.kind]) return cmsFail("TOO_LARGE", `File too large: ${sniff.kind.toLowerCase()} limit is ${MAX_BYTES[sniff.kind] / 1048576} MB.`);
  const m = uploadMetaSchema.safeParse(input.meta);
  if (!m.success) return cmsFail("VALIDATION", m.error.issues[0]?.message ?? "Invalid details.");
  const meta = m.data;
  if (sniff.kind === "IMAGE") {
    if (!meta.credit || !meta.licence) return cmsFail("VALIDATION", "Credit and licence are required for images.");
    if (!meta.acknowledged) return cmsFail("VALIDATION", "Confirm that the image does not depict the Prophets, the Sahaba or other revered figures.");
  }

  const base = randomBytes(16).toString("hex");
  const key = `${base}.${sniff.ext}`;
  const store = getStorage();
  let body = input.bytes;
  let thumb: Buffer | null = null;
  if (sniff.kind === "IMAGE") {
    try {
      ({ main: body, thumb } = await processImage(input.bytes, sniff.mime));
    } catch {
      return cmsFail("BAD_IMAGE", "The image could not be read. It may be corrupt.");
    }
  }
  const written: string[] = [];
  try {
    await store.put(key, body); written.push(key);
    if (thumb) { await store.put(thumbKey(key), thumb); written.push(thumbKey(key)); }
    const row = await db.media.create({
      data: { kind: sniff.kind, url: mediaUrlFor(key), mimeType: sniff.mime, sizeBytes: body.length, captionMl: meta.captionMl, captionEn: meta.captionEn, credit: meta.credit || null, licence: meta.licence || null, uploadedById: actor.id },
    });
    await writeAudit(actor, "media.upload", "Media", row.id, { kind: sniff.kind, mime: sniff.mime, bytes: body.length });
    return { ok: true, media: toRow(row), note: sniff.kind === "IMAGE" ? undefined : "Compression pending (needs ffmpeg): stored as uploaded." };
  } catch (e) {
    await Promise.all(written.map((k) => store.remove(k).catch(() => undefined)));
    throw e;
  }
}

export async function updateMedia(actor: CmsActor, id: string, raw: unknown): Promise<CmsResult<{ media: MediaRow }>> {
  const d = deny(actor);
  if (d) return d;
  const m = mediaMetaSchema.safeParse(raw);
  if (!m.success) return cmsFail("VALIDATION", m.error.issues[0]?.message ?? "Invalid details.");
  const cur = await db.media.findUnique({ where: { id } });
  if (!cur) return cmsFail("NOT_FOUND", "Media not found.");
  if (cur.kind === "IMAGE" && (!m.data.credit || !m.data.licence)) return cmsFail("VALIDATION", "Credit and licence are required for images.");
  const row = await db.media.update({ where: { id }, data: { captionMl: m.data.captionMl, captionEn: m.data.captionEn, credit: m.data.credit || null, licence: m.data.licence || null } });
  await writeAudit(actor, "media.update", "Media", id);
  return { ok: true, media: toRow(row) };
}

export type MediaUsage = { type: "Article" | "Era" | "Timeline item" | "Article body"; label: string; href: string };

/** Everything that still references this media item (cover/audio/image foreign keys + embeds inside article bodies). */
export async function findMediaUsages(id: string): Promise<MediaUsage[]> {
  const m = await db.media.findUnique({ where: { id }, select: { url: true } });
  const url = m?.url ?? `/media/${id}`;
  const [covers, audios, eras, items, bodies] = await Promise.all([
    db.article.findMany({ where: { coverId: id }, select: { id: true, slug: true } }),
    db.article.findMany({ where: { audioId: id }, select: { id: true, slug: true } }),
    db.era.findMany({ where: { coverId: id }, select: { slug: true } }),
    db.timelineItem.findMany({ where: { imageId: id }, select: { id: true, titleEn: true, titleMl: true } }),
    // Parameterised raw query (no string interpolation): block embeds are JSON, so match the id or url inside the JSON text.
    db.$queryRaw<{ id: string; slug: string }[]>`
      SELECT DISTINCT a.id, a.slug FROM "ArticleTranslation" t JOIN "Article" a ON a.id = t."articleId"
      WHERE position(${url}::text in (coalesce(t.body::text, '') || coalesce(t."detailedBody"::text, ''))) > 0
         OR position(${id}::text in (coalesce(t.body::text, '') || coalesce(t."detailedBody"::text, ''))) > 0`,
  ]);
  return [
    ...covers.map((a): MediaUsage => ({ type: "Article", label: `${a.slug} (cover)`, href: `/admin/articles/${a.id}` })),
    ...audios.map((a): MediaUsage => ({ type: "Article", label: `${a.slug} (audio)`, href: `/admin/articles/${a.id}` })),
    ...eras.map((e): MediaUsage => ({ type: "Era", label: `${e.slug} (cover)`, href: "/admin/eras" })),
    ...items.map((t): MediaUsage => ({ type: "Timeline item", label: t.titleEn || t.titleMl || t.id, href: "/admin/timeline" })),
    ...bodies.map((a): MediaUsage => ({ type: "Article body", label: `${a.slug} (embedded in text)`, href: `/admin/articles/${a.id}` })),
  ];
}

export async function deleteMedia(actor: CmsActor, id: string): Promise<CmsResult<{ usages?: MediaUsage[] }>> {
  const d = deny(actor);
  if (d) return d;
  const m = await db.media.findUnique({ where: { id } });
  if (!m) return cmsFail("NOT_FOUND", "Media not found.");
  const usages = await findMediaUsages(id);
  if (usages.length) return { ok: false, code: "IN_USE", error: `Still used by ${usages.length} item(s): ${usages.slice(0, 5).map((u) => u.label).join(", ")}${usages.length > 5 ? "…" : ""}. Remove it from them first.`, usages } as CmsResult<{ usages?: MediaUsage[] }>;
  await db.media.delete({ where: { id } });
  const key = keyFromUrl(m.url);
  if (key) {
    const store = getStorage();
    await store.remove(key).catch(() => undefined);
    if (m.kind === "IMAGE") await store.remove(thumbKey(key)).catch(() => undefined);
  }
  await writeAudit(actor, "media.delete", "Media", id, { url: m.url });
  return { ok: true };
}
