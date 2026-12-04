import { describe, expect, it } from "vitest";
import { eraDates, groupByLetter, yearRange } from "./format";

describe("browse format", () => {
  it("yearRange", () => {
    expect(yearRange(11, 40, "AH")).toBe("11–40 AH");
    expect(yearRange(undefined, 632, "CE")).toBe("632 CE");
    expect(yearRange(undefined, undefined, "CE")).toBeNull();
  });
  it("eraDates", () => {
    expect(eraDates({ startHijri: 11, endHijri: 40, startGreg: 632, endGreg: 661 }, "AH", "CE")).toEqual({ hijri: "11–40 AH", greg: "632–661 CE" });
  });
  it("groupByLetter groups adjacent items", () => {
    const g = groupByLetter([{ t: "അ1" }, { t: "അ2" }, { t: "ക" }], (x) => x.t);
    expect(g.map((x) => x.items.length)).toEqual([2, 1]);
  });
});
