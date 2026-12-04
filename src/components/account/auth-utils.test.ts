import { describe, expect, it } from "vitest";
import { passwordRules, safeNext } from "./auth-utils";

describe("safeNext", () => {
  it("accepts same-site paths", () => {
    expect(safeNext("/library")).toBe("/library");
    expect(safeNext("/search?q=a")).toBe("/search?q=a");
  });
  it("rejects open redirects", () => {
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "", undefined, "/a\nb"]) expect(safeNext(bad)).toBe("/");
  });
  it("uses the first of repeated params", () => {
    expect(safeNext(["/a", "/b"])).toBe("/a");
  });
});

describe("passwordRules", () => {
  it("checks length, letter, digit", () => {
    expect(passwordRules("abc")).toEqual({ len: false, letter: true, digit: false });
    expect(passwordRules("abcdefghi1")).toEqual({ len: true, letter: true, digit: true });
    expect(passwordRules("1234567890")).toEqual({ len: true, letter: false, digit: true });
  });
});
