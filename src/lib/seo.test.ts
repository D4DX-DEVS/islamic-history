import { describe, expect, it } from "vitest";
import {
  absoluteUrl, articleJsonLd, articleTextChunks, breadcrumbJsonLd, buildMetadata, clip, eventJsonLd, forCard, jsonLdString,
  personJsonLd, placeJsonLd, validateShareQuote, DISALLOWED_PATHS,
} from "./seo";
import { pickFlags } from "./flags";
import type { Block } from "./content/types";

const L = (ml: string, en = "") => ({ ml, en });
const body: Block[] = [
  { id: "1", type: "heading", level: 2, text: L("ഹിജ്റ", "The Hijra") },
  { id: "2", type: "paragraph", text: L("പ്രവാചകൻ **മദീനയിലേക്ക്** യാത്ര ചെയ്തു.", "He travelled to *Madinah*.") },
  { id: "3", type: "list", ordered: false, items: [L("ഒന്ന്", "one"), L("രണ്ട്", "two")] },
];
const article = { title: L("ഹിജ്റ", "Hijra"), summary: L("സംഗ്രഹം", "Summary"), keyPoints: [L("പ്രധാന കാര്യം", "Key")], body };

describe("absoluteUrl / clip", () => {
  it("joins cleanly", () => {
    expect(absoluteUrl("https://x.org/", "/a")).toBe("https://x.org/a");
    expect(absoluteUrl("https://x.org", "a")).toBe("https://x.org/a");
    expect(absoluteUrl("https://x.org/", "/")).toBe("https://x.org");
  });
  it("clips on a word boundary with ellipsis and leaves short text", () => {
    expect(clip("short text")).toBe("short text");
    const c = clip("word ".repeat(100), 50);
    expect([...c].length).toBeLessThanOrEqual(50);
    expect(c.endsWith("…")).toBe(true);
  });
});

describe("buildMetadata", () => {
  it("emits canonical, OG article type, twitter large card and noindex for demo", () => {
    const m = buildMetadata({ title: "T", description: "D", path: "/articles/a", base: "https://x.org", locale: "ml", type: "article", publishedTime: "2025-01-01", image: "https://x.org/api/share-card?slug=a", noindex: true });
    expect(m.alternates.canonical).toBe("https://x.org/articles/a");
    expect(m.openGraph.type).toBe("article");
    expect(m.openGraph.locale).toBe("ml_IN");
    expect(m.twitter.card).toBe("summary_large_image");
    expect(m.robots).toEqual({ index: false, follow: false });
  });
  it("omits robots and images when not given", () => {
    const m = buildMetadata({ title: "T", path: "/x", base: "https://x.org", locale: "en" });
    expect("robots" in m).toBe(false);
    expect(m.twitter.card).toBe("summary");
    expect("images" in m.openGraph).toBe(false);
  });
});

describe("JSON-LD", () => {
  it("breadcrumb positions and absolute urls", () => {
    const j = breadcrumbJsonLd("https://x.org", [{ name: "Home", path: "/" }, { name: "A", path: "/a" }]);
    expect(j.itemListElement.map((i) => [i.position, i.item])).toEqual([[1, "https://x.org"], [2, "https://x.org/a"]]);
  });
  it("article has no author or rating", () => {
    const j = articleJsonLd({ base: "https://x.org", path: "/articles/a", headline: "H", inLanguage: "ml" });
    expect(j["@type"]).toBe("Article");
    expect("author" in j || "aggregateRating" in j).toBe(false);
  });
  it("drops empty optional fields", () => {
    const p = personJsonLd({ base: "https://x.org", path: "/people/a", name: "N", description: "", alternateNames: [] });
    expect(Object.keys(p)).not.toContain("description");
    expect(Object.keys(p)).not.toContain("alternateName");
    expect(eventJsonLd({ base: "b", path: "/e", name: "E", year: 624 }).startDate).toBe("624");
    expect(placeJsonLd({ base: "b", path: "/p", name: "P", lat: 1, lng: 2 }).geo).toEqual({ "@type": "GeoCoordinates", latitude: 1, longitude: 2 });
  });
  it("escapes < in serialised JSON-LD", () => {
    expect(jsonLdString({ a: "</script><b>" })).not.toContain("<");
  });
});

describe("share quote validation", () => {
  const chunks = articleTextChunks(article);
  it("collects both languages with inline markers stripped", () => {
    expect(chunks).toContain("പ്രവാചകൻ മദീനയിലേക്ക് യാത്ര ചെയ്തു.");
    expect(chunks).toContain("He travelled to Madinah.");
  });
  it("accepts a real excerpt, normalising whitespace", () => {
    const r = validateShareQuote("  മദീനയിലേക്ക്\n  യാത്ര   ചെയ്തു ", chunks);
    expect(r).toEqual({ ok: true, quote: "മദീനയിലേക്ക് യാത്ര ചെയ്തു" });
  });
  it("rejects forged, stitched, empty and overlong quotes", () => {
    expect(validateShareQuote("പ്രവാചകൻ ഇങ്ങനെ പറഞ്ഞു", chunks)).toEqual({ ok: false, reason: "NOT_IN_ARTICLE" });
    expect(validateShareQuote("യാത്ര ചെയ്തു. ഒന്ന്", chunks)).toEqual({ ok: false, reason: "NOT_IN_ARTICLE" });
    expect(validateShareQuote("  ", chunks)).toEqual({ ok: false, reason: "EMPTY" });
    const long = "a".repeat(301);
    expect(validateShareQuote(long, [long])).toEqual({ ok: false, reason: "TOO_LONG" });
    expect(validateShareQuote("a".repeat(300), ["a".repeat(300)]).ok).toBe(true);
  });
  it("forCard strips joiners only", () => {
    expect(forCard("ഇസ്‌ലാമിക")).toBe("ഇസ്ലാമിക");
  });
});

describe("robots constants / flags", () => {
  it("disallows private areas", () => {
    expect([...DISALLOWED_PATHS]).toEqual(["/admin", "/api", "/library", "/settings", "/sign-in", "/sign-up"]);
  });
  it("flags default to true when unset and honour explicit false", () => {
    expect(pickFlags({})).toEqual({ featureMaps: true, featureQuizzes: true, featureDonations: true, featureLeaderboard: true, featureOfflineDownloads: true });
    expect(pickFlags({ featureMaps: false, featureDonations: false })).toMatchObject({ featureMaps: false, featureDonations: false, featureQuizzes: true });
  });
});
