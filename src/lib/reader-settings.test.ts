import { describe, it, expect } from "vitest";
import { DEFAULT_SETTINGS, changedFrom, sanitizeSettings } from "./reader-settings";

describe("changedFrom", () => {
  it("keeps only what differs from the account settings", () => {
    expect(changedFrom(DEFAULT_SETTINGS, DEFAULT_SETTINGS)).toEqual({});
    expect(changedFrom(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, fontStep: 4 })).toEqual({ fontStep: 4 });
  });
});

describe("sanitizeSettings", () => {
  it("returns defaults for junk", () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings("x")).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings({ theme: "neon", fontStep: "big", mlFont: 3 })).toEqual(DEFAULT_SETTINGS);
  });
  it("clamps steps and keeps valid values", () => {
    expect(sanitizeSettings({ theme: "dark", fontStep: 99, lineStep: -4, mlFont: "anek" })).toEqual({ theme: "dark", fontStep: 4, lineStep: 0, mlFont: "anek" });
  });
});
