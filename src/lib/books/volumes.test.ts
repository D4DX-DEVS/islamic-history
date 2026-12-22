import { describe, expect, it } from "vitest";
import { splitVolumes, volumeOf } from "./volumes";

describe("volumes", () => {
  it("numbers series books and ignores others", () => {
    expect(volumeOf("millat-e-islamiyah")).toBe(1);
    expect(volumeOf("millat-e-islamiyah-4")).toBe(4);
    expect(volumeOf("another-book")).toBeNull();
  });
  it("always gives four slots in order, whatever order the books come in", () => {
    const { volumes, others } = splitVolumes([{ slug: "millat-e-islamiyah-3" }, { slug: "x" }, { slug: "millat-e-islamiyah" }]);
    expect(volumes.map((v) => [v.number, v.book?.slug ?? null])).toEqual([[1, "millat-e-islamiyah"], [2, null], [3, "millat-e-islamiyah-3"], [4, null]]);
    expect(others).toEqual([{ slug: "x" }]);
  });
});
