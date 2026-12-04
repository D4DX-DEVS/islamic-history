// Derives the client IP for rate limiting without trusting client-supplied headers.
// A client can send any X-Forwarded-For; each trusted proxy APPENDS the address it saw.
// So the trustworthy entry is the one TRUSTED_PROXY_HOPS positions from the END (default 1 = our own proxy).
export function trustedHops(env: string | undefined = process.env.TRUSTED_PROXY_HOPS): number {
  const n = Number.parseInt(env ?? "", 10);
  return Number.isInteger(n) && n >= 1 && n <= 10 ? n : 1;
}

export function clientIp(headers: Headers, hops: number = trustedHops()): string {
  const parts = (headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const fromXff = parts.length >= hops ? parts[parts.length - hops] : undefined;
  return fromXff || headers.get("x-real-ip")?.trim() || "local";
}
