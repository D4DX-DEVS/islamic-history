import { describe, expect, it } from "vitest";
import { articleFromSubheading, sameBody } from "./article-body";
import { periodLabel, yearsLabel } from "./period";
import { checkYears } from "@/server/cms/books-fields";

describe("articleFromSubheading", () => {
  const body = "ഒന്ന് **രണ്ട്**.[^3]\n\n> കവിത\n\n--- 2\n\nമൂന്ന്.";
  const made = articleFromSubheading(body, [{ number: 3, text: "കുറിപ്പ്" }, { number: 4, text: "x" }]);
  it("keeps every line in order and adds only the cited footnotes", () => {
    expect(made.map((b) => ("text" in b ? b.text.ml : ""))).toEqual(["ഒന്ന് **രണ്ട്**.[3]", "കവിത", "**2**", "മൂന്ന്.", "അടിക്കുറിപ്പുകൾ", "[3] കുറിപ്പ്"]);
  });
  it("notices a separately edited article but ignores footnote changes", () => {
    expect(sameBody(made, articleFromSubheading(body, []))).toBe(true);
    expect(sameBody([{ ...made[0], text: { ml: "മാറ്റി", en: "" } }, ...made.slice(1)], made)).toBe(false);
    expect(sameBody(null, made)).toBe(false);
  });
});

describe("period labels", () => {
  it("uses the first known years", () => {
    expect(yearsLabel({ startHijri: 11, endHijri: 40, startGreg: 632, endGreg: 660 }, "ml")).toBe("ഹി. 11–40 / ക്രി. 632–660");
    expect(yearsLabel({ startGreg: 680, endGreg: 680 }, "ml")).toBe("ക്രി. 680");
    expect(yearsLabel({}, "ml")).toBeNull();
    expect(periodLabel("millat-e-islamiyah", "ml", {}, { startHijri: 1 })).toBe("കാലക്രമം 1 · ഹി. 1");
    expect(periodLabel("millat-e-islamiyah", "ml", null)).toBe("കാലക്രമം 1");
    expect(periodLabel("other", "ml", null)).toBeNull();
  });
  it("rejects an end before the start", () => {
    expect(checkYears({ startHijri: 5, endHijri: 4, startGreg: 1 })).toEqual({ endHijri: "End must not be before start" });
  });
});
