// Public delivery URLs for media. The database always stores the stable path `/media/<key>` (see media-types.ts); when DigitalOcean
// Spaces + CDN are configured, public pages are given the CDN URL of the same object instead. Nothing is rewritten in the database,
// so the CDN host can change (or be switched off) without a data migration, and `/media/<key>` keeps working as a fallback.
// Only the CDN endpoint and folder are read here: neither is a secret (they appear in every public image URL).
import type { Block, ImageRef } from "@/lib/content/types";
import { keyFromUrl, isSafeKey } from "@/lib/media-types";

const trimSlashes = (s: string) => s.replace(/^\/+|\/+$/g, "");

/** `https://<cdn>/<folder>` when the CDN is configured (and Spaces with it), else null. */
export function cdnBase(env: Record<string, string | undefined> = process.env): string | null {
  const cdn = env.DO_SPACES_CDN_ENDPOINT?.trim();
  if (!cdn || !env.DO_SPACES_BUCKET?.trim() || !env.DO_SPACES_KEY?.trim()) return null;
  const folder = trimSlashes(env.DO_SPACES_FOLDER?.trim() ?? "");
  return `${cdn.replace(/\/+$/, "")}${folder ? `/${folder}` : ""}`;
}

/** CDN URL for a stored media path; any other URL (YouTube, external, already absolute) is returned unchanged. */
export function publicMediaUrl(url: string, base?: string | null): string;
export function publicMediaUrl(url: string | undefined, base?: string | null): string | undefined;
export function publicMediaUrl(url: string | undefined, base: string | null = cdnBase()): string | undefined {
  if (!url || !base) return url;
  const key = keyFromUrl(url);
  return key && isSafeKey(key) ? `${base}/${key}` : url;
}

const img = (r: ImageRef, base: string | null): ImageRef => ({ ...r, url: publicMediaUrl(r.url, base) });

type PictureRow = { id: string; url: string; captionMl: string | null; captionEn: string | null; credit: string | null };
/** A media-library image as the website shows it: CDN address, caption (also used as its description) and credit. */
export function publicPicture(m: PictureRow): ImageRef {
  const caption = { ml: m.captionMl ?? m.captionEn ?? "", en: m.captionEn ?? m.captionMl ?? "" };
  return { mediaId: m.id, url: publicMediaUrl(m.url), alt: caption, caption, credit: m.credit ?? undefined };
}

/** Article body with every media-library image/audio/video URL pointed at the CDN (other blocks untouched). */
export function publicBlocks(blocks: Block[], base: string | null = cdnBase()): Block[] {
  if (!base) return blocks;
  return blocks.map((b) => {
    if (b.type === "image") return { ...b, url: publicMediaUrl(b.url, base) };
    if (b.type === "gallery") return { ...b, images: b.images.map((i) => img(i, base)) };
    if ((b.type === "audio" || b.type === "video") && b.source === "media") return { ...b, url: publicMediaUrl(b.url, base) };
    return b;
  });
}
