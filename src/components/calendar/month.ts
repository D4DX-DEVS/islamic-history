import { toHijri, type HijriDate } from "../../lib/hijri";

const DAY = 86_400_000;
const weekdayFmt = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Asia/Kolkata" });
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const weekdayIndex = (d: Date) => WD.indexOf(weekdayFmt.format(d));

export type MonthCell = { hijriDay: number; gregorian: Date };
export type HijriMonth = { year: number; month: number; cells: MonthCell[]; startWeekday: number };

export const clampAdj = (n: number) => (Number.isFinite(n) ? Math.max(-2, Math.min(2, Math.trunc(n))) : 0);

/** Real date of the 1st of the Hijri month `offset` months away from the month containing `today` (adj applied consistently). */
export function monthStart(today: Date, offset: number, adj = 0): Date {
  const h = (d: Date) => toHijri(d, adj);
  let d = new Date(today.getTime() - (h(today).day - 1) * DAY);
  for (let i = 0; i < Math.abs(offset); i++) {
    if (offset > 0) {
      d = new Date(d.getTime() + 28 * DAY);
      while (h(d).day !== 1) d = new Date(d.getTime() + DAY);
    } else {
      d = new Date(d.getTime() - DAY); // last day of previous month
      d = new Date(d.getTime() - (h(d).day - 1) * DAY);
    }
  }
  return d;
}

export function buildMonth(today: Date, offset: number, adj = 0): HijriMonth {
  const start = monthStart(today, offset, adj);
  const first: HijriDate = toHijri(start, adj);
  const cells: MonthCell[] = [];
  for (let i = 0; i < 31; i++) {
    const g = new Date(start.getTime() + i * DAY);
    const h = toHijri(g, adj);
    if (h.month !== first.month) break;
    cells.push({ hijriDay: h.day, gregorian: g });
  }
  return { year: first.year, month: first.month, cells, startWeekday: weekdayIndex(start) };
}
