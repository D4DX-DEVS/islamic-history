// Integration tests against the seeded local DB (needs db:up + db:seed).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { invalidateSearchIndex, runSearch } from "./service";
import { search } from "@/lib/content/repo";

const RUN = `srch${Date.now()}`;
const TITLE = `Zyxqwv${RUN}`;
let draftId = "";

beforeAll(async () => {
  const era = await db.era.findFirstOrThrow({ where: { slug: "seerah" } });
  const a = await db.article.create({
    data: { slug: `it-${RUN}`, eraId: era.id, isDemo: true, status: "DRAFT", translations: { create: [{ lang: "en", title: TITLE, summary: "draft", keyPoints: [], body: [] }] } },
  });
  draftId = a.id;
  invalidateSearchIndex();
});
afterAll(async () => {
  await db.article.deleteMany({ where: { id: draftId } });
  invalidateSearchIndex();
  await db.$disconnect();
});

const personSlugs = async (q: string) => (await runSearch(q)).results.filter((r) => r.kind === "person").map((r) => r.slug);

describe("FR-42/43 seeded name variants", () => {
  it.each([
    ["khalid", "khalid"], ["khaled", "khalid"], ["khaalid", "khalid"], ["kalid", "khalid"], ["ഖാലിദ്", "khalid"], ["ഖാലിദ് ഇബ്നുൽ വലീദ് (റ)", "khalid"], ["خالد", "khalid"],
    ["Uthman", "uthman"], ["Usman", "uthman"], ["Osman", "uthman"], ["uthmaan", "uthman"], ["ഉസ്മാൻ", "uthman"], ["ഉഥ്മാൻ", "uthman"], ["عثمان", "uthman"],
    ["umar", "umar"], ["omar", "umar"], ["ഉമർ", "umar"], ["عمر", "umar"],
  ])("%s -> %s", async (q, slug) => expect(await personSlugs(q)).toContain(slug));

  it("khalid returns person and articles within 1 second", async () => {
    invalidateSearchIndex();
    const t0 = performance.now();
    const { results } = await runSearch("khalid");
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(results.some((r) => r.kind === "person" && r.slug === "khalid")).toBe(true);
    expect(results.some((r) => r.kind === "article" && r.slug === "khalid-sword-of-allah")).toBe(true);
  });
  it("repo.search keeps working", async () => expect((await search("khalid")).length).toBeGreaterThan(0));
});

describe("FR-108 year search", () => {
  it("1 AH to 11 AH returns seeded events and a year descriptor", async () => {
    const o = await runSearch("1 AH to 11 AH");
    expect(o.year).toMatchObject({ from: 1, to: 11, unit: "AH" });
    const ev = o.results.filter((r) => r.kind === "event").map((r) => r.slug);
    expect(ev).toEqual(expect.arrayContaining(["hijra", "badr"]));
    expect(ev).not.toContain("yarmouk");
  });
  it("636 CE returns Yarmouk", async () => {
    expect((await runSearch("636 CE")).results.map((r) => r.slug)).toContain("yarmouk");
  });
});

describe("unpublished exclusion", () => {
  it("draft article is never returned", async () => {
    expect((await runSearch(TITLE)).results.some((r) => r.slug === `it-${RUN}`)).toBe(false);
    invalidateSearchIndex();
    expect((await runSearch(TITLE)).results.some((r) => r.slug === `it-${RUN}`)).toBe(false);
  });
  it("article unpublished inside the cache window is filtered by the safety net", async () => {
    await db.article.update({ where: { id: draftId }, data: { status: "PUBLISHED", publishedAt: new Date() } });
    invalidateSearchIndex();
    expect((await runSearch(TITLE)).results.some((r) => r.slug === `it-${RUN}`)).toBe(true);
    await db.article.update({ where: { id: draftId }, data: { status: "ARCHIVED" } }); // cache still holds it
    expect((await runSearch(TITLE)).results.some((r) => r.slug === `it-${RUN}`)).toBe(false);
  });
});

describe("zero results", () => {
  it("returns nothing for gibberish", async () => expect((await runSearch("qqzzxxww")).results).toEqual([]));
});

describe("eras are searchable", () => {
  it("an era name finds the era itself, first, linking to its page", async () => {
    const { results } = await runSearch("Prophetic Era");
    expect(results[0]).toMatchObject({ kind: "era", slug: "prophetic-era", href: "/eras/prophetic-era" });
  });
  it("an era name also finds the published content filed under that era (era name ranks below direct title hits)", async () => {
    const { results } = await runSearch("seerah");
    expect(results.some((r) => r.kind === "era" && r.slug === "seerah")).toBe(true);
    expect(results.some((r) => r.kind === "article" && r.slug === "hijra-to-madinah")).toBe(true);
    expect(results.some((r) => r.kind === "article" && r.slug === `it-${RUN}`)).toBe(false); // drafts stay hidden
    const { results: badr } = await runSearch("badr");
    expect(badr.some((r) => r.kind === "era")).toBe(false);
  });
  it("era results respect the type and era filters", async () => {
    expect((await runSearch("seerah", { kind: "article" })).results.some((r) => r.kind === "era")).toBe(false);
    expect((await runSearch("seerah", { eraSlugs: ["rashidun"] })).results.some((r) => r.slug === "seerah")).toBe(false);
    expect((await runSearch("Seerah", { eraSlugs: ["seerah"] })).results[0]).toMatchObject({ kind: "era", slug: "seerah" });
  });
});
