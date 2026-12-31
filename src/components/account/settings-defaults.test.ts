import { describe, expect, it } from "vitest";
import { parseSettings } from "./settings-defaults";

describe("parseSettings", () => {
  it("fills defaults for null and junk", () => {
    expect(parseSettings(null).fontSize).toBe(2);
    expect(parseSettings("x").theme).toBe("light");
    expect(parseSettings({ fontSize: 99 }).fontSize).toBe(2);
  });
  it("reads the removed \"system\" theme as light and keeps the other settings", () => {
    const s = parseSettings({ theme: "system", fontSize: 4 });
    expect(s.theme).toBe("light");
    expect(s.fontSize).toBe(4);
  });
  it("keeps valid stored values and defaults the rest", () => {
    const s = parseSettings({ theme: "dark", hijriAdjust: -1 });
    expect(s.theme).toBe("dark");
    expect(s.hijriAdjust).toBe(-1);
    expect(s.notifyTime).toBe("07:00");
  });
});
