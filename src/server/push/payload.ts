// Push payload contract shared with public/push-handler.js. Keep it small (push services cap ~4 KB).
export type PushPayload = { title: string; body: string; url: string; tag: string };
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Same-origin path only: must start with a single "/" (rejects protocol-relative and absolute URLs). */
export const safePath = (u: string): string => (/^\/(?![/\\])\S*$/.test(u) ? u : "/");

export function makePayload(p: PushPayload): PushPayload {
  return { title: clip(p.title, 80), body: clip(p.body, 180), url: safePath(p.url).slice(0, 200), tag: clip(p.tag, 60) };
}
export const serializePayload = (p: PushPayload): string => JSON.stringify(makePayload(p));
