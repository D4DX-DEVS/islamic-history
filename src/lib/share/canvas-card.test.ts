import { describe, expect, it } from "vitest";
import { wrapText } from "./canvas-card";

const measure = (s: string) => [...s].length * 10;
describe("wrapText", () => {
  it("wraps on spaces", () => expect(wrapText("aaa bbb ccc", 70, measure)).toEqual(["aaa bbb", "ccc"]));
  it("splits very long words by code point", () => {
    const out = wrapText("abcdefghij", 40, measure);
    expect(out).toEqual(["abcd", "efgh", "ij"]);
  });
  it("keeps Malayalam clusters' code points intact (no loss)", () => {
    const w = "ചേർക്കും".repeat(3);
    expect(wrapText(w, 50, measure).join("")).toBe(w);
  });
  it("empty input gives no lines", () => expect(wrapText("  ", 50, measure)).toEqual([]));
});
