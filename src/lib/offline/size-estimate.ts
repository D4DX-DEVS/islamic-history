// Size estimate shown BEFORE a download (FR-68). Exact when every HEAD returned Content-Length, otherwise an honest heuristic.
export type AssetKind = "page" | "image" | "audio" | "static";
export type SizeProbe = { url: string; kind: AssetKind; bytes: number | null };

/** Fallback sizes per kind when the server gives no Content-Length (compressed responses often omit it). */
export const HEURISTIC_BYTES: Record<AssetKind, number> = { page: 80_000, image: 200_000, audio: 2_500_000, static: 0 };

export type Estimate = { bytes: number; exact: boolean; unknown: number };

export function estimateTotal(probes: SizeProbe[]): Estimate {
  let bytes = 0, unknown = 0;
  for (const p of probes) {
    if (p.bytes != null && p.bytes >= 0) bytes += p.bytes;
    else { bytes += HEURISTIC_BYTES[p.kind]; unknown++; }
  }
  return { bytes, exact: unknown === 0, unknown };
}

/** Cover images are only known after a page is fetched, so they are added as heuristic-only probes (one per article). */
export function withExpectedImages(probes: SizeProbe[], articleCount: number, include: boolean): SizeProbe[] {
  if (!include) return probes;
  return [...probes, ...Array.from({ length: articleCount }, (_, i) => ({ url: `#expected-image-${i}`, kind: "image" as const, bytes: null }))];
}

export function formatBytes(n: number): string {
  if (!isFinite(n) || n <= 0) return "0 KB";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

export function usagePercent(used: number, quota: number): number {
  if (!quota || quota <= 0) return 0;
  return Math.min(100, Math.round((used / quota) * 100));
}
