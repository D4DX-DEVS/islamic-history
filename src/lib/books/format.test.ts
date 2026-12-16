import { describe, expect, it } from "vitest";
import { footnoteRefs, parseBookText, plainText, readingMinutes, splitInline } from "./format";

describe("book text format", () => {
  it("parses paragraphs, verses, parts and boxes", () => {
    const text = [
      "--- 1", "", "First line", "continues here.", "", "> verse one", "> verse two", "", "Second para[^3].",
      "", "### Family line", "| A → B", "| B → C", "", "--- 2", "Last.",
    ].join("\n");
    expect(parseBookText(text)).toEqual([
      { type: "part", label: "1" },
      { type: "p", text: "First line continues here." },
      { type: "verse", lines: ["verse one", "verse two"] },
      { type: "p", text: "Second para[^3]." },
      { type: "box", title: "Family line", lines: ["A → B", "B → C"] },
      { type: "part", label: "2" },
      { type: "p", text: "Last." },
    ]);
  });

  it("handles empty input and Windows line endings", () => {
    expect(parseBookText("")).toEqual([]);
    expect(parseBookText(null)).toEqual([]);
    expect(parseBookText("a\r\n\r\nb")).toEqual([{ type: "p", text: "a" }, { type: "p", text: "b" }]);
  });

  it("splits bold runs and footnote markers", () => {
    expect(splitInline("**ഹി. 1:** text[^12] end")).toEqual([
      { kind: "bold", text: "ഹി. 1:" }, { kind: "text", text: " text" }, { kind: "fn", n: 12 }, { kind: "text", text: " end" },
    ]);
    expect(splitInline("plain")).toEqual([{ kind: "text", text: "plain" }]);
  });

  it("lists cited footnotes once, in order", () => {
    expect(footnoteRefs("a[^2] b[^1]", "c[^2] d[^7]", null)).toEqual([2, 1, 7]);
  });

  it("strips markers for plain text and estimates reading time", () => {
    expect(plainText("> **x**[^1]\n--- 2")).toBe("x\n2");
    expect(readingMinutes("")).toBe(1);
    expect(readingMinutes(Array(800).fill("വാക്ക്").join(" "))).toBe(5);
  });
});
