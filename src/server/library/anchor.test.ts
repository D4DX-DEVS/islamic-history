import { describe, expect, it } from "vitest";
import { excerpt, resolveAnchor, segmentsFor } from "./anchor";
import { nextProgress } from "./progress";
import { highlightCreateSchema } from "./schemas";

describe("resolveAnchor", () => {
  const t = "the cat sat on the mat";
  it("uses exact offsets", () => expect(resolveAnchor(t, { text: "cat", startOffset: 4, endOffset: 7 })).toEqual({ start: 4, end: 7, via: "offsets" }));
  it("falls back to nearest text search", () => expect(resolveAnchor(t, { text: "the", startOffset: 12, endOffset: 15 })).toEqual({ start: 15, end: 18, via: "search" }));
  it("returns null when passage changed", () => expect(resolveAnchor(t, { text: "dog", startOffset: 4, endOffset: 7 })).toBeNull());
});
describe("segmentsFor", () => {
  it("splits across nodes", () => expect(segmentsFor([3, 4, 5], 2, 9)).toEqual([{ node: 0, from: 2, to: 3 }, { node: 1, from: 0, to: 4 }, { node: 2, from: 0, to: 2 }]));
});
describe("excerpt", () => { it("truncates", () => expect(excerpt("a ".repeat(200), 10).length).toBeLessThanOrEqual(10)); });
describe("nextProgress", () => {
  it("is monotonic and completes at 90", () => {
    expect(nextProgress({ percent: 60, completed: false }, 30).percent).toBe(60);
    expect(nextProgress(null, 89).completed).toBe(false);
    expect(nextProgress(null, 90).completed).toBe(true);
    expect(nextProgress({ percent: 95, completed: true }, 10)).toEqual({ percent: 95, completed: true });
  });
});
describe("highlight schema", () => {
  const ok = { slug: "a", lang: "ml", text: "x", blockId: "b1", startOffset: 0, endOffset: 1 };
  it("accepts valid and defaults colour", () => expect(highlightCreateSchema.parse(ok).color).toBe("amber"));
  it("rejects bad input", () => {
    expect(highlightCreateSchema.safeParse({ ...ok, endOffset: 0 }).success).toBe(false);
    expect(highlightCreateSchema.safeParse({ ...ok, text: "" }).success).toBe(false);
    expect(highlightCreateSchema.safeParse({ ...ok, note: "n".repeat(2001) }).success).toBe(false);
    expect(highlightCreateSchema.safeParse({ ...ok, color: "red" }).success).toBe(false);
  });
});
