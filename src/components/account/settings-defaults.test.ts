import { describe, expect, it } from "vitest";
import { parseSettings, readerDefaults } from "./settings-defaults";

describe("parseSettings", () => {
  it("fills defaults for null and junk", () => {
    expect(parseSettings(null).fontSize).toBe(1);
    expect(parseSettings("x").theme).toBe("light");
    expect(parseSettings({ fontSize: 99 }).fontSize).toBe(1);
  });
  it("gives the reader its own defaults when nothing is stored, and the account's choices otherwise", () => {
    expect(readerDefaults(parseSettings(null))).toEqual({ fontStep: 1, lineStep: 1, mlFont: "serif" });
    expect(readerDefaults(parseSettings({ fontSize: 4, lineSpacing: 2, malayalamFont: "sans" }))).toEqual({ fontStep: 4, lineStep: 2, mlFont: "anek" });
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
