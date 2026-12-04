// IST (Asia/Kolkata, UTC+5:30, no DST) helpers. Pure.
const IST_MS = 330 * 60_000;
const shifted = (d: Date) => new Date(d.getTime() + IST_MS);

/** YYYY-MM-DD in IST. */
export const istDateKey = (d: Date): string => shifted(d).toISOString().slice(0, 10);
/** Minutes since IST midnight. */
export const istMinutes = (d: Date): number => { const s = shifted(d); return s.getUTCHours() * 60 + s.getUTCMinutes(); };
/** Whole days since 1970-01-01 for the IST calendar date (deterministic rotation). */
export const istDayNumber = (d: Date): number => Math.floor(shifted(d).getTime() / 86_400_000);
/** Parse "HH:mm" to minutes; null if invalid. */
export function parseHm(s: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
  return m ? +m[1] * 60 + +m[2] : null;
}
/** True when today's IST time has reached notifyTime. */
export function hasTimePassed(notifyTime: string, now: Date): boolean {
  const t = parseHm(notifyTime);
  return t !== null && istMinutes(now) >= t;
}
