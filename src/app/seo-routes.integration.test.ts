import { describe, expect, it, vi } from "vitest";
import { writeFileSync } from "node:fs";
import { db } from "@/lib/db";

vi.mock("@/server/session", () => ({ getCurrentUser: async () => null }));

import { buildSitemap } from "./sitemap";
import robots from "./robots";
import { GET as shareCard } from "./api/share-card/route";
import { GET as validate } from "./api/share-card/validate/route";
import { GET as flagsGet } from "./api/flags/route";
import { articleTextChunks } from "@/lib/seo";
import { getArticle } from "@/lib/content/repo";

describe("sitemap + robots + flags (integration, read-only)", () => {
  it("sitemap has absolute static urls, only published non-demo articles, no hreflang", async () => {
    const sm = await buildSitemap("https://example.org/");
    expect(sm.every((e) => e.url.startsWith("https://example.org"))).toBe(true);
    expect(sm.some((e) => e.url === "https://example.org")).toBe(true);
    expect(sm.some((e) => e.url === "https://example.org/explore")).toBe(true);
    expect(sm.some((e) => e.url.includes("/admin") || e.url.includes("/api"))).toBe(false);
    expect(sm.every((e) => !("alternates" in e))).toBe(true);
    const arts = await db.article.findMany({ where: { status: "PUBLISHED", isDemo: false }, select: { slug: true, updatedAt: true } });
    for (const a of arts) {
      const e = sm.find((x) => x.url === `https://example.org/articles/${a.slug}`);
      expect(e?.lastModified).toEqual(a.updatedAt);
    }
    const hidden = await db.article.findMany({ where: { OR: [{ status: { not: "PUBLISHED" } }, { isDemo: true }] }, select: { slug: true } });
    for (const h of hidden) expect(sm.some((x) => x.url.endsWith(`/articles/${h.slug}`))).toBe(false);
  });
  it("robots disallows private areas and links the sitemap", () => {
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.disallow).toEqual(expect.arrayContaining(["/admin", "/api", "/library", "/settings", "/sign-in", "/sign-up"]));
    expect(String(r.sitemap)).toMatch(/\/sitemap\.xml$/);
  });
  it("flags endpoint returns five booleans with short cache", async () => {
    const res = await flagsGet();
    const j = await res.json();
    expect(Object.keys(j).sort()).toEqual(["featureDonations", "featureLeaderboard", "featureMaps", "featureOfflineDownloads", "featureQuizzes"]);
    expect(Object.values(j).every((v) => typeof v === "boolean")).toBe(true);
    expect(res.headers.get("cache-control")).toContain("max-age=30");
  });
});

describe("share-card route (integration)", () => {
  const call = (qs: string, ip = "t1") => shareCard(new Request(`http://localhost/api/share-card?${qs}`, { headers: { "x-forwarded-for": ip } }));
  it("400 on bad input, 404 unknown slug", async () => {
    expect((await call("slug=")).status).toBe(400);
    expect((await call("slug=../etc")).status).toBe(400);
    expect((await call("slug=does-not-exist-xyz")).status).toBe(404);
  });
  it("renders an English-only PNG (title card) and never draws Malayalam text", async () => {
    const row = await db.article.findFirst({ where: { status: "PUBLISHED" }, select: { slug: true } });
    if (!row) return;
    const ok = await call(`slug=${row.slug}`);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("image/png");
    expect(ok.headers.get("cache-control")).toContain("max-age");
    const buf = Buffer.from(await ok.arrayBuffer());
    expect(buf.subarray(1, 4).toString()).toBe("PNG");
    if (process.env.SHARE_CARD_OUT) writeFileSync(process.env.SHARE_CARD_OUT, buf);
    // pre-base vowel signs (e.g. "ലേഖന") must be refused, even if the text is real
    const ml = await call(`slug=${row.slug}&q=${encodeURIComponent("ലേഖന വാചകം ചേർക്കും")}`);
    expect(ml.status).toBe(422);
    expect((await ml.json()).error).toBe("malayalam_client_render");
    const tooLong = await call(`slug=${row.slug}&q=${"a".repeat(301)}`);
    expect(tooLong.status).toBe(400);
    const forged = await call(`slug=${row.slug}&q=${encodeURIComponent("this sentence is not in the article xyz")}`);
    expect(forged.status).toBe(400);
  });
  it("validate endpoint: accepts a real excerpt (any language), refuses forged / overlong", async () => {
    const row = await db.article.findFirst({ where: { status: "PUBLISHED" }, select: { slug: true } });
    if (!row) return;
    const a = (await getArticle(row.slug))!;
    const chunk = articleTextChunks(a).find((c) => c.length > 20)!;
    const vcall = (qs: string, ip = "v1") => validate(new Request(`http://localhost/api/share-card/validate?${qs}`, { headers: { "x-forwarded-for": ip } }));
    const ok = await vcall(`slug=${row.slug}&q=${encodeURIComponent(chunk.slice(0, 40))}`);
    expect(ok.status).toBe(200);
    const j = await ok.json();
    expect(j.ok).toBe(true);
    expect(j.title).toEqual({ ml: a.title.ml, en: a.title.en });
    expect((await vcall(`slug=${row.slug}&q=${encodeURIComponent("forged quotation xyz 123")}`)).status).toBe(400);
    expect((await vcall(`slug=${row.slug}&q=${"a".repeat(301)}`)).status).toBe(400);
    expect((await vcall("slug=nope-xyz&q=abc")).status).toBe(404);
  });
  it("rate limits per ip", async () => {
    let last = 0;
    for (let i = 0; i < 35; i++) last = (await call("slug=nope-rate", "rl-ip")).status;
    expect(last).toBe(429);
  });
});
