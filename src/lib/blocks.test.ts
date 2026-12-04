import { describe, expect, it } from "vitest";
import { diffBodies, estimateMinutes, isSafeUrl, makeBlock, mergeTranslatorBody, parseBody, parseInline, youtubeId, BLOCK_TYPES } from "./blocks";

const para = (id: string, ml = "മലയാളം", en = "English") => ({ id, type: "paragraph", text: { ml, en } });

describe("parseBody", () => {
  it("accepts every block type produced by the editor factories (once filled in)", () => {
    for (const t of BLOCK_TYPES) {
      const b = makeBlock(t) as Record<string, unknown>;
      expect(b.type).toBe(t);
    }
    expect(parseBody([makeBlock("paragraph"), makeBlock("heading"), makeBlock("list"), makeBlock("table"), makeBlock("quote")]).ok).toBe(true);
  });
  it("rejects duplicate ids, unknown types and oversize lists", () => {
    expect(parseBody([para("a"), para("a")])).toMatchObject({ ok: false });
    expect(parseBody([{ id: "x", type: "script" }])).toMatchObject({ ok: false, error: expect.stringContaining("Unknown block type") });
    expect(parseBody(Array.from({ length: 301 }, (_, i) => para(`p${i}`))).ok).toBe(false);
  });
  it("validates quran refs and warns on bad format", () => {
    const q = (ref: string) => [{ id: "q", type: "quran", arabic: "x", translation: { ml: "", en: "" }, ref }];
    expect(parseBody(q("2:255")).ok).toBe(true);
    expect(parseBody(q("2:255-257")).ok).toBe(true);
    for (const bad of ["255", "0:1", "115:1", "2:0", "2:5-3", "2:a"]) expect(parseBody(q(bad)).ok).toBe(false);
  });
  it("only allows YouTube hosts for youtube sources and safe urls elsewhere", () => {
    const v = (url: string, source = "youtube") => [{ id: "v", type: "video", source, url, caption: { ml: "", en: "" } }];
    expect(parseBody(v("https://youtu.be/dQw4w9WgXcQ")).ok).toBe(true);
    expect(parseBody(v("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")).ok).toBe(true);
    expect(parseBody(v("https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ")).ok).toBe(false);
    expect(parseBody(v("http://youtube.com/watch?v=dQw4w9WgXcQ")).ok).toBe(false);
    expect(parseBody(v("javascript:alert(1)", "media")).ok).toBe(false);
    expect(parseBody(v("/media/a1b2c3.mp4", "media")).ok).toBe(true);
  });
  it("rejects javascript: links inside text and ragged tables", () => {
    expect(parseBody([para("a", "[x](javascript:alert(1))")]).ok).toBe(false);
    const t = { id: "t", type: "table", header: true, rows: [[{ ml: "", en: "" }, { ml: "", en: "" }], [{ ml: "", en: "" }]] };
    expect(parseBody([t]).ok).toBe(false);
  });
  it("rejects unknown keys (strict)", () => {
    expect(parseBody([{ ...para("a"), html: "<b>" }]).ok).toBe(false);
  });
});

describe("helpers", () => {
  it("youtubeId", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://vimeo.com/123456789")).toBeNull();
  });
  it("isSafeUrl", () => {
    expect(isSafeUrl("/eras/x")).toBe(true);
    expect(isSafeUrl("//evil.com")).toBe(false);
    expect(isSafeUrl("data:text/html,x")).toBe(false);
  });
  it("estimateMinutes has a floor of 1", () => {
    expect(estimateMinutes([])).toBe(1);
    expect(estimateMinutes([para("a", Array(450).fill("w").join(" "), "")])).toBe(3);
  });
  it("diffBodies counts added/removed/changed", () => {
    expect(diffBodies([para("a"), para("b")], [para("a", "changed"), para("c")])).toEqual({ added: 1, removed: 1, changed: 1 });
  });
});

describe("parseInline", () => {
  it("parses bold, italic and safe links; never emits html", () => {
    expect(parseInline("a **b** *c* [d](https://x.org)")).toEqual([
      { t: "text", v: "a " }, { t: "bold", c: [{ t: "text", v: "b" }] }, { t: "text", v: " " }, { t: "italic", c: [{ t: "text", v: "c" }] },
      { t: "text", v: " " }, { t: "link", href: "https://x.org", c: [{ t: "text", v: "d" }] },
    ]);
    expect(parseInline("[x](javascript:alert)")).toEqual([{ t: "text", v: "x" }]);
    expect(parseInline("<script>*a*</script>")[0]).toEqual({ t: "text", v: "<script>" });
  });
});

describe("mergeTranslatorBody (FR-86)", () => {
  const stored = [para("a"), { id: "q", type: "quran", arabic: "نص", translation: { ml: "ം", en: "old" }, ref: "1:1" }, { id: "l", type: "list", ordered: false, items: [{ ml: "1", en: "" }] }];
  it("takes only .en leaves from the submission", () => {
    const sub = [
      { id: "a", type: "paragraph", text: { ml: "TAMPER", en: "new en" } },
      { id: "q", type: "quran", arabic: "TAMPER", translation: { ml: "TAMPER", en: "new" }, ref: "2:2" },
      { id: "l", type: "list", ordered: true, items: [{ ml: "TAMPER", en: "item en" }] },
    ];
    const r = mergeTranslatorBody(stored, sub);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.body[0]).toEqual({ id: "a", type: "paragraph", text: { ml: "മലയാളം", en: "new en" } });
    expect(r.body[1]).toMatchObject({ arabic: "نص", ref: "1:1", translation: { ml: "ം", en: "new" } });
    expect(r.body[2]).toMatchObject({ ordered: false, items: [{ ml: "1", en: "item en" }] });
  });
  it("rejects added, removed, reordered or retyped blocks and list items", () => {
    expect(mergeTranslatorBody(stored, [...stored, para("n")]).ok).toBe(false);
    expect(mergeTranslatorBody(stored, stored.slice(1)).ok).toBe(false);
    expect(mergeTranslatorBody(stored, [stored[1], stored[0], stored[2]]).ok).toBe(false);
    expect(mergeTranslatorBody(stored, [{ ...para("a"), type: "heading" }, stored[1], stored[2]]).ok).toBe(false);
    expect(mergeTranslatorBody(stored, [stored[0], stored[1], { ...stored[2], items: [] }]).ok).toBe(false);
  });
});

describe("URL hardening", () => {
  it("isSafeUrl rejects backslash paths and control characters", () => {
    expect(isSafeUrl("/\\evil.com")).toBe(false);
    expect(isSafeUrl("/\t/evil.com")).toBe(false);
    expect(isSafeUrl("/ok\nx")).toBe(false);
    expect(isSafeUrl("https://exa\tmple.com")).toBe(false);
    expect(isSafeUrl("/eras/x")).toBe(true);
    expect(isSafeUrl("https://example.org/a")).toBe(true);
  });
  it("image / audio / video blocks must use same-site /media/ paths (video may use YouTube)", () => {
    const cap = { ml: "", en: "" };
    const img = (url: string) => [{ id: "i", type: "image", url, alt: cap, caption: cap }];
    expect(parseBody(img("/media/abc123.webp")).ok).toBe(true);
    for (const bad of ["https://evil.com/x.png", "/uploads/x.png", "/media/../etc/passwd", "/media/a?x=1", "//evil.com/media/a", "/\\evil.com", "javascript:alert(1)"]) expect(parseBody(img(bad)).ok, bad).toBe(false);
    const gal = (url: string) => [{ id: "g", type: "gallery", images: [{ url, alt: cap, caption: cap }] }];
    expect(parseBody(gal("/media/abc.jpg")).ok).toBe(true);
    expect(parseBody(gal("https://evil.com/a.jpg")).ok).toBe(false);
    const av = (type: string, source: string, url: string) => [{ id: "a", type, source, url, caption: cap }];
    expect(parseBody(av("audio", "media", "/media/a.mp3")).ok).toBe(true);
    expect(parseBody(av("audio", "media", "https://evil.com/a.mp3")).ok).toBe(false);
    expect(parseBody(av("video", "media", "https://evil.com/a.mp4")).ok).toBe(false);
    expect(parseBody(av("video", "youtube", "https://youtu.be/dQw4w9WgXcQ")).ok).toBe(true);
    expect(parseBody(av("audio", "youtube", "https://youtu.be/dQw4w9WgXcQ")).ok).toBe(false);
  });
});
