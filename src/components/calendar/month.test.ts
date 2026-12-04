import { describe, expect, it } from "vitest";
import { buildMonth, clampAdj, monthStart } from "./month";
import { toHijri } from "../../lib/hijri";

const today = new Date("2026-12-01T06:00:00Z");

describe("hijri month grid", () => {
  it("starts on day 1 and has 29 or 30 days", () => {
    const m = buildMonth(today, 0);
    expect(m.cells[0].hijriDay).toBe(1);
    expect([29, 30]).toContain(m.cells.length);
    expect(m.startWeekday).toBeGreaterThanOrEqual(0);
  });
  it("contains today's hijri day in the current month", () => {
    const m = buildMonth(today, 0);
    const t = toHijri(today);
    expect(m.month).toBe(t.month);
    expect(m.cells.some((c) => c.hijriDay === t.day)).toBe(true);
  });
  it("next then previous returns to same month", () => {
    const a = monthStart(today, 0).getTime();
    expect(monthStart(monthStart(today, 1), -1).getTime()).toBe(a);
  });
  it("walks across a year boundary", () => {
    const y = buildMonth(today, 0).year;
    expect(buildMonth(today, 12).year).toBe(y + 1);
    expect(buildMonth(today, -12).year).toBe(y - 1);
  });
  it("clamps adjustment to ±2", () => {
    expect(clampAdj(5)).toBe(2);
    expect(clampAdj(-9)).toBe(-2);
    expect(clampAdj(NaN)).toBe(0);
  });
});
