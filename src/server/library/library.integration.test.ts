import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { deleteAccount } from "../auth-core";
import { clearHistory, listHistory, removeHistory } from "./history";
import { addToList, createList, deleteList, getLists, removeFromList, renameList } from "./lists";
import { allHighlights, createHighlight, deleteHighlight, highlightsForArticle, updateHighlight } from "./highlights";
import { getContinueReading, recordView, saveProgress } from "./progress";
import { mostRead } from "./most-read";
import { highlightCreateSchema } from "./schemas";

const RUN = `lib-it-${Date.now()}`;
let a = "", b = "", slug = "";
const hl = (s = slug) => highlightCreateSchema.parse({ slug: s, lang: "ml", text: "abc", blockId: "b1", startOffset: 0, endOffset: 3 });

beforeAll(async () => {
  const art = await db.article.findFirstOrThrow({ where: { status: "PUBLISHED" }, select: { slug: true } });
  slug = art.slug;
  a = (await db.user.create({ data: { email: `${RUN}-a@x.test` } })).id;
  b = (await db.user.create({ data: { email: `${RUN}-b@x.test` } })).id;
});
afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: RUN } } });
  await db.$disconnect();
});

describe("history", () => {
  it("dedupes within 30 min, records after, respects opt-out", async () => {
    const t0 = new Date();
    expect(await recordView(a, slug, {}, t0)).toMatchObject({ ok: true, recorded: true });
    expect(await recordView(a, slug, {}, new Date(t0.getTime() + 10 * 60_000))).toMatchObject({ recorded: false });
    expect(await recordView(a, slug, {}, new Date(t0.getTime() + 31 * 60_000))).toMatchObject({ recorded: true });
    expect(await db.readingHistory.count({ where: { userId: a } })).toBe(2);
    expect(await recordView(b, slug, { analyticsOptOut: true })).toMatchObject({ ok: true, recorded: false });
    expect(await db.readingHistory.count({ where: { userId: b } })).toBe(0);
    expect((await recordView(a, "no-such-article", {})).ok).toBe(false);
  });
  it("lists newest first; remove is owner-only; clear", async () => {
    const h = await listHistory(a);
    expect(h[0].readAt.getTime()).toBeGreaterThan(h[1].readAt.getTime());
    expect(await removeHistory(b, h[0].id)).toBe(false);
    expect(await removeHistory(a, h[0].id)).toBe(true);
    expect(await clearHistory(b)).toBe(0);
    expect(await listHistory(a)).toHaveLength(1);
    expect((await mostRead(new Date(Date.now() - 86_400_000), 50)).some((m) => m.slug === slug)).toBe(true);
    expect(await clearHistory(a)).toBe(1);
  });
});

describe("progress", () => {
  it("is monotonic, completes at 90, still stored for opted-out users", async () => {
    expect(await saveProgress(a, slug, 40)).toMatchObject({ percent: 40, completed: false });
    expect(await saveProgress(a, slug, 20)).toMatchObject({ percent: 40 });
    expect((await getContinueReading(a))?.slug).toBe(slug);
    expect(await saveProgress(a, slug, 92)).toMatchObject({ percent: 92, completed: true });
    expect(await saveProgress(a, slug, 10)).toMatchObject({ percent: 92, completed: true });
    expect(await getContinueReading(a)).toBeNull();
    expect(await saveProgress(b, slug, 55)).toMatchObject({ percent: 55 });
    expect((await saveProgress(b, "nope", 5)).ok).toBe(false);
  });
});

describe("reading lists ownership", () => {
  it("CRUD and cross-user isolation", async () => {
    const l = await createList(a, "My list");
    if (!l.ok) throw new Error("create");
    expect((await addToList(a, l.id, slug)).ok).toBe(true);
    expect((await addToList(a, l.id, slug)).ok).toBe(true); // idempotent
    expect((await getLists(a))[0].items).toHaveLength(1);
    expect(await getLists(b)).toHaveLength(0);
    expect((await addToList(b, l.id, slug)).ok).toBe(false);
    expect((await renameList(b, l.id, "hacked")).ok).toBe(false);
    expect((await removeFromList(b, l.id, slug)).ok).toBe(false);
    expect((await deleteList(b, l.id)).ok).toBe(false);
    expect((await renameList(a, l.id, "Renamed")).ok).toBe(true);
    expect((await getLists(a))[0].name).toBe("Renamed");
    expect((await removeFromList(a, l.id, slug)).ok).toBe(true);
    expect((await deleteList(a, l.id)).ok).toBe(true);
    expect(await getLists(a)).toHaveLength(0);
  });
});

describe("highlights", () => {
  it("CRUD, ownership and unknown article", async () => {
    const r = await createHighlight(a, { ...hl(), note: "  hi " });
    if (!r.ok) throw new Error("create");
    expect(r.highlight.note).toBe("hi");
    expect((await createHighlight(a, hl("no-such"))).ok).toBe(false);
    expect(await highlightsForArticle(b, slug)).toHaveLength(0);
    expect((await updateHighlight(b, { id: r.highlight.id, note: "x" })).ok).toBe(false);
    expect((await deleteHighlight(b, r.highlight.id)).ok).toBe(false);
    expect((await updateHighlight(a, { id: r.highlight.id, note: null, color: "green" })).ok).toBe(true);
    const [h] = await allHighlights(a);
    expect(h).toMatchObject({ note: null, color: "green" });
    expect((await deleteHighlight(a, r.highlight.id)).ok).toBe(true);
  });
});

describe("account deletion cascades", () => {
  it("removes all library rows", async () => {
    const c = await db.user.create({ data: { email: `${RUN}-c@x.test` } });
    await recordView(c.id, slug, {});
    await saveProgress(c.id, slug, 50);
    const l = await createList(c.id, "x");
    if (l.ok) await addToList(c.id, l.id, slug);
    await createHighlight(c.id, hl());
    expect((await deleteAccount({ userId: c.id, confirmPhrase: "DELETE" })).ok).toBe(true);
    expect(await db.readingHistory.count({ where: { userId: c.id } })).toBe(0);
    expect(await db.readingProgress.count({ where: { userId: c.id } })).toBe(0);
    expect(await db.readingList.count({ where: { userId: c.id } })).toBe(0);
    expect(await db.highlight.count({ where: { userId: c.id } })).toBe(0);
  });
});
