import { describe, it, expect } from "vitest";
import { splitByTerms } from "./glossary-split";

describe("splitByTerms", () => {
  it("returns text untouched with no terms", () => expect(splitByTerms("abc", [])).toEqual([{ kind: "text", text: "abc" }]));
  it("splits around terms, case-insensitive", () => {
    expect(splitByTerms("The Hijra and hijra.", [{ slug: "hijra", text: "hijra" }])).toEqual([
      { kind: "text", text: "The " }, { kind: "term", text: "Hijra", slug: "hijra" }, { kind: "text", text: " and " }, { kind: "term", text: "hijra", slug: "hijra" }, { kind: "text", text: "." },
    ]);
  });
  it("escapes regex characters", () => {
    expect(splitByTerms("a (RA) b", [{ slug: "x", text: "(RA)" }])[1]).toEqual({ kind: "term", text: "(RA)", slug: "x" });
  });
});
