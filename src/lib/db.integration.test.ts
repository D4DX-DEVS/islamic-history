// The PostgreSQL semantics restored on MongoDB by src/lib/db.ts and the CRUD engine's foreign-key check, against the real local
// MongoDB replica set (needs `npm run db:up` + migrated or seeded data).
import { afterAll, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { delegate } from "@/server/cms/crud/delegate";

vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));
const T = `dbsem${Date.now()}`;

afterAll(async () => {
  await db.searchLog.deleteMany({ where: { query: { startsWith: T } } });
  await db.user.deleteMany({ where: { email: { startsWith: T } } });
  await db.article.deleteMany({ where: { slug: { startsWith: T } } });
  await db.banner.deleteMany({ where: { titleMl: { startsWith: T } } });
  await db.$disconnect();
});

describe("MongoDB keeps PostgreSQL semantics", () => {
  it("stores omitted optional fields as null, so `field: null` and `not: null` filters behave as in SQL", async () => {
    const u = await db.user.create({ data: { email: `${T}-a@x.test` } });
    const raw = (await db.user.findRaw({ filter: { _id: u.id } })) as unknown as Record<string, unknown>[];
    expect(raw[0]).toHaveProperty("deletedAt", null);
    expect(raw[0]).toHaveProperty("phone", null);
    expect(await db.user.count({ where: { id: u.id, deletedAt: null } })).toBe(1);
    expect(await db.user.count({ where: { id: u.id, phone: { not: null } } })).toBe(0);
  });
  it("fills nested creates too, without touching keys Prisma sets itself", async () => {
    const era = await db.era.findFirstOrThrow();
    const a = await db.article.create({ data: { slug: `${T}-art`, eraId: era.id, translations: { create: [{ lang: "ml", title: "t", keyPoints: [] }] } } });
    const t = (await db.articleTranslation.findRaw({ filter: { articleId: a.id } })) as unknown as Record<string, unknown>[];
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ summary: null, body: null, translatedById: null });
    expect(await db.article.count({ where: { id: a.id, topicId: null, coverId: null } })).toBe(1);
  });
  it("allows many users without an email / phone (partial unique indexes), but not two with the same email", async () => {
    await db.user.createMany({ data: [{ name: `${T} n1` }, { name: `${T} n2` }].map((d, i) => ({ ...d, email: i ? null : `${T}-b@x.test` })) });
    await db.user.create({ data: { name: `${T} n3`, email: `${T}-c@x.test` } });
    await expect(db.user.create({ data: { email: `${T}-c@x.test` } })).rejects.toMatchObject({ code: "P2002" });
    await db.user.deleteMany({ where: { name: { startsWith: T } } });
  });
  it("matches text filters literally (regex characters escaped)", async () => {
    await db.searchLog.createMany({ data: [{ query: `${T} a+b (c)`, results: 1 }, { query: `${T} aab c`, results: 1 }] });
    expect(await db.searchLog.count({ where: { query: { contains: "a+b (c)" } } })).toBe(1);
    expect(await db.searchLog.count({ where: { query: { startsWith: `${T} a.b` } } })).toBe(0);
    expect(await db.searchLog.count({ where: { query: { contains: `${T} A+B`, mode: "insensitive" } } })).toBe(1);
  });
  it("never matches NULL in lt / lte comparisons, like SQL", async () => {
    await db.banner.createMany({ data: [{ titleMl: `${T} none` }, { titleMl: `${T} past`, endsAt: new Date(Date.now() - 60_000) }] });
    expect(await db.banner.count({ where: { titleMl: { startsWith: T }, endsAt: { lte: new Date() } } })).toBe(1);
    expect(await db.banner.count({ where: { titleMl: { startsWith: T }, NOT: { endsAt: { lte: new Date() } } } })).toBe(0); // SQL: NOT(NULL <= x) is unknown
  });
  it("treats an empty createMany as zero rows", async () => {
    expect(await db.searchLog.createMany({ data: [] })).toEqual({ count: 0 });
  });
  it("re-runs a transaction that loses a write conflict, so the loser sees the winner's change", async () => {
    const b = await db.banner.create({ data: { titleMl: `${T} race`, sortOrder: 0 } });
    const bump = () => db.$transaction(async (tx) => {
      const cur = await tx.banner.findUniqueOrThrow({ where: { id: b.id } });
      await new Promise((r) => setTimeout(r, 30));
      return tx.banner.updateMany({ where: { id: b.id, sortOrder: cur.sortOrder }, data: { sortOrder: cur.sortOrder + 1 } });
    });
    const rs = await Promise.all([bump(), bump()]);
    expect(rs.map((r) => r.count).sort()).toEqual([1, 1]); // serialised: both applied, one after the other
    expect((await db.banner.findUniqueOrThrow({ where: { id: b.id } })).sortOrder).toBe(2);
  });
  it("CRUD engine rejects a link to a record that does not exist (P2003), and sees rows created in the same transaction", async () => {
    await expect(delegate(db, "eventPerson").createMany({ data: [{ eventId: "missing-event", personId: "missing-person" }] })).rejects.toMatchObject({ code: "P2003" });
    expect(Prisma.PrismaClientKnownRequestError).toBeDefined();
    const era = await db.era.findFirstOrThrow();
    const ok = await db.$transaction(async (tx) => {
      const a = await tx.article.create({ data: { slug: `${T}-fk`, eraId: era.id } });
      await delegate(tx, "articleTranslation").create({ data: { articleId: a.id, lang: "ml", title: "t", keyPoints: [] } });
      return a.id;
    });
    expect(await db.articleTranslation.count({ where: { articleId: ok } })).toBe(1);
  });
});
