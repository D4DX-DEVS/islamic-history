import "server-only";
// Minimal in-memory sliding-window limiter (per server instance). Replace with Redis/Upstash when running multiple instances.
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) { hits.set(key, recent); return false; }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}

/** Failure-counting limiter: `allowed()` peeks, `hit()` records an attempt. Callers reserve with hit() BEFORE slow work and release() on success, so parallel guesses cannot all slip past the check. */
export function failureLimiter(key: string, max: number, windowMs: number) {
  const prune = () => { const now = Date.now(); const r = (hits.get(key) ?? []).filter((t) => now - t < windowMs); hits.set(key, r); return r; };
  return {
    allowed: () => prune().length < max,
    hit: () => { const r = prune(); r.push(Date.now()); hits.set(key, r); },
    /** Undo the most recent hit() (gives back a reservation once the attempt turned out successful). */
    release: () => { const r = prune(); r.pop(); hits.set(key, r); },
    reset: () => hits.delete(key),
  };
}
