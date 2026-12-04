// Integration tests for the generic CMS CRUD engine against the real local PostgreSQL (needs db:up + db:seed).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import type { CmsActor } from "./guard";
import { createEntity, deleteEntity, getEntity, listEntities, updateEntity } from "./crud/service";
import { deleteMarker, deleteRoute, listMapChildren, saveMarker, saveRoute } from "./crud/children";
import { slugify } from "./crud/slug";
import { ENTITY_LIST } from "./crud/entities";

// guard.ts imports the Auth.js session helper; the core under test never calls it (actors are passed in), so stub it out.
vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));

const P = `crudt${Date.now()}`;
let editor: CmsActor, translator: CmsActor, reviewer: CmsActor, publisher: CmsActor, admin: CmsActor;
let seedPersonId = "";

const actor = async (email: string): Promise<CmsActor> => {
  const u = await db.user.findUniqueOrThrow({ where: { email } });
  return { id: u.id, role: u.adminRole! };
};
const era = (over: Record<string, unknown> = {}) => ({ nameMl: "യുഗം", nameEn: `${P} Era`, published: true, ...over });
type Fe = { fieldErrors: Record<string, string> };
async function mkEra(over: Record<string, unknown> = {}) {
  const r = await createEntity(editor, "eras", era(over));
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r;
}

beforeAll(async () => {
  [editor, translator, reviewer, publisher] = await Promise.all(["editor", "translator", "reviewer", "publisher"].map((n) => actor(`${n}@local.test`)));
  admin = await actor(process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@local.test");
  seedPersonId = (await db.person.findFirstOrThrow()).id;
});

afterAll(async () => {
  await db.mapMarker.deleteMany({ where: { labelMl: { startsWith: P } } });
  await db.timelineItem.deleteMany({ where: { OR: [{ titleEn: { startsWith: P } }, { event: { slug: { startsWith: P } } }] } });
  await db.event.deleteMany({ where: { slug: { startsWith: P } } });
  await db.person.deleteMany({ where: { slug: { startsWith: P } } });
  await db.historicalMap.deleteMany({ where: { slug: { startsWith: P } } });
  await db.place.deleteMany({ where: { slug: { startsWith: P } } });
  await db.reference.deleteMany({ where: { title: { startsWith: P } } });
  await db.notification.deleteMany({ where: { titleMl: { startsWith: P } } });
  await db.banner.deleteMany({ where: { titleMl: { startsWith: P } } });
  await db.topic.deleteMany({ where: { slug: { startsWith: P } } });
  await db.era.deleteMany({ where: { slug: { startsWith: P } } });
  await db.auditLog.deleteMany({ where: { OR: [{ detail: { path: ["label"], string_starts_with: P } }, { detail: { path: ["slug"], string_starts_with: P } }, { detail: { path: ["name"], string_starts_with: P } }] } });
  await db.$disconnect();
});

describe("registry", () => {
  it("defines the 12 entities with the right capabilities", () => {
    expect(ENTITY_LIST.map((e) => e.key).sort()).toEqual(["banners", "dynasties", "eras", "events", "glossary", "maps", "notifications", "people", "places", "references", "timeline", "topics"]);
    for (const e of ENTITY_LIST) expect(e.cap).toBe(e.key === "banners" || e.key === "notifications" ? "notification.send" : "entity.edit");
  });
  it("slugify is Malayalam-safe (ASCII only, empty for pure Malayalam so callers fall back)", () => {
    expect(slugify("Abū Bakr al-Ṣiddīq")).toBe("abu-bakr-al-siddiq");
    expect(slugify("അബൂബക്കർ")).toBe("");
  });
});

describe("RBAC (FR-82/84)", () => {
  it("translator and reviewer cannot write any entity", async () => {
    for (const a of [translator, reviewer]) {
      expect(await createEntity(a, "eras", era())).toMatchObject({ ok: false, code: "FORBIDDEN" });
      expect(await updateEntity(a, "eras", "x", era())).toMatchObject({ ok: false, code: "FORBIDDEN" });
      expect(await deleteEntity(a, "eras", "x")).toMatchObject({ ok: false, code: "FORBIDDEN" });
      expect(await saveMarker(a, "x", null, {})).toMatchObject({ ok: false, code: "FORBIDDEN" });
    }
    expect(await db.era.count({ where: { slug: { startsWith: P } } })).toBe(0);
  });
  it("but every CMS role can view content lists", async () => {
    for (const a of [translator, reviewer, publisher]) expect(await listEntities(a, "eras")).toMatchObject({ ok: true });
  });
  it("publisher writes notifications and banners only; editor cannot", async () => {
    const n = { titleMl: `${P} അറിയിപ്പ്`, bodyMl: "ശരീരം", audience: "all", kind: "announcement" };
    expect(await createEntity(publisher, "eras", era())).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await createEntity(publisher, "places", { nameMl: "x", nameEn: `${P} p` })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await createEntity(publisher, "notifications", n)).toMatchObject({ ok: true });
    expect(await createEntity(publisher, "banners", { titleMl: `${P} ബാനർ`, active: true })).toMatchObject({ ok: true });
    expect(await createEntity(editor, "notifications", n)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await listEntities(editor, "banners")).toMatchObject({ ok: false, code: "FORBIDDEN" });
  });
  it("unknown entity key is NOT_FOUND", async () => {
    expect(await listEntities(admin, "users")).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(await createEntity(admin, "article", {})).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});

describe("validation", () => {
  it("returns per-field errors", async () => {
    const r = await createEntity(editor, "eras", { nameEn: "", startHijri: "abc" });
    expect(r).toMatchObject({ ok: false, code: "VALIDATION" });
    expect((r as unknown as Fe).fieldErrors).toMatchObject({ nameMl: "Required", nameEn: "Required" });
    expect((r as unknown as Fe).fieldErrors.startHijri).toBeTruthy();
  });
  it("era end before start is rejected", async () => {
    expect(await createEntity(editor, "eras", era({ startHijri: "100", endHijri: "50" }))).toMatchObject({ ok: false, fieldErrors: { endHijri: expect.any(String) } });
  });
  it("place lat/lng range and pairing", async () => {
    const base = { nameMl: "സ്ഥലം", nameEn: `${P} Place` };
    expect(await createEntity(editor, "places", { ...base, lat: "91", lng: "10" })).toMatchObject({ ok: false, fieldErrors: { lat: expect.any(String) } });
    expect(await createEntity(editor, "places", { ...base, lat: "10", lng: "-181" })).toMatchObject({ ok: false, fieldErrors: { lng: expect.any(String) } });
    expect(await createEntity(editor, "places", { ...base, lat: "10" })).toMatchObject({ ok: false, fieldErrors: { lng: expect.any(String) } });
    const ok = await createEntity(editor, "places", { ...base, lat: "21.42", lng: "39.83" });
    expect(ok).toMatchObject({ ok: true });
    expect(await db.place.findUniqueOrThrow({ where: { id: (ok as { id: string }).id } })).toMatchObject({ lat: 21.42, lng: 39.83 });
  });
  it("event hijri month 1-12, day 1-30, day needs month", async () => {
    const base = { nameMl: "സംഭവം", nameEn: `${P} Ev`, type: "OTHER" };
    expect(await createEntity(editor, "events", { ...base, hijriMonth: "13" })).toMatchObject({ ok: false, fieldErrors: { hijriMonth: expect.any(String) } });
    expect(await createEntity(editor, "events", { ...base, hijriMonth: "1", hijriDay: "31" })).toMatchObject({ ok: false, fieldErrors: { hijriDay: expect.any(String) } });
    expect(await createEntity(editor, "events", { ...base, hijriDay: "5" })).toMatchObject({ ok: false, fieldErrors: { hijriMonth: expect.any(String) } });
  });
  it("Quran reference needs surah:ayah (surah 1-114); format only", async () => {
    const q = (number: string) => createEntity(editor, "references", { kind: "QURAN", title: `${P} Quran`, number });
    for (const bad of ["", "2", "2-255", "115:1", "0:1", "2:0", "a:b", "2:255:1"]) expect(await q(bad)).toMatchObject({ ok: false, fieldErrors: { number: expect.any(String) } });
    expect(await q("2:255")).toMatchObject({ ok: true });
    expect(await q("114:6")).toMatchObject({ ok: true });
  });
  it("Hadith needs collection title and number; web needs url; url scheme restricted", async () => {
    expect(await createEntity(editor, "references", { kind: "HADITH", title: "", number: "12" })).toMatchObject({ ok: false, fieldErrors: { title: expect.any(String) } });
    expect(await createEntity(editor, "references", { kind: "HADITH", title: `${P} Bukhari`, number: "" })).toMatchObject({ ok: false, fieldErrors: { number: expect.any(String) } });
    expect(await createEntity(editor, "references", { kind: "HADITH", title: `${P} Bukhari`, number: "1", disputed: true })).toMatchObject({ ok: true });
    expect(await createEntity(editor, "references", { kind: "WEB", title: `${P} web` })).toMatchObject({ ok: false, fieldErrors: { url: expect.any(String) } });
    expect(await createEntity(editor, "references", { kind: "WEB", title: `${P} web`, url: "javascript:alert(1)" })).toMatchObject({ ok: false, fieldErrors: { url: expect.any(String) } });
    expect(await createEntity(editor, "references", { kind: "WEB", title: `${P} web`, url: "https://example.org/x" })).toMatchObject({ ok: true });
  });
  it("banner link and schedule window; notification schedule stored but never sent", async () => {
    expect(await createEntity(publisher, "banners", { titleMl: `${P} b`, linkUrl: "//evil.example" })).toMatchObject({ ok: false, fieldErrors: { linkUrl: expect.any(String) } });
    expect(await createEntity(publisher, "banners", { titleMl: `${P} b`, startsAt: "2030-01-02T10:00", endsAt: "2030-01-01T10:00" })).toMatchObject({ ok: false, fieldErrors: { endsAt: expect.any(String) } });
    const r = await createEntity(publisher, "notifications", { titleMl: `${P} n`, bodyMl: "b", audience: "all", kind: "reminder", scheduledAt: "2030-01-01T10:00", sentAt: "2020-01-01T00:00" });
    expect(r).toMatchObject({ ok: true });
    const row = await db.notification.findUniqueOrThrow({ where: { id: (r as { id: string }).id } });
    expect(row.sentAt).toBeNull(); // sentAt can only be set by a future delivery job
    expect(row.scheduledAt?.toISOString()).toBe("2030-01-01T10:00:00.000Z");
    expect(row.createdById).toBe(publisher.id);
    expect(await createEntity(publisher, "notifications", { titleMl: `${P} n`, bodyMl: "b", audience: "everyone", kind: "reminder" })).toMatchObject({ ok: false, fieldErrors: { audience: expect.any(String) } });
  });
});

describe("slugs", () => {
  it("generates from the English name when the Malayalam name cannot be slugified, and keeps it unique", async () => {
    const a = await mkEra({ nameMl: "അബൂബക്കർ", nameEn: `${P} Same Name` });
    const b = await mkEra({ nameMl: "അബൂബക്കർ", nameEn: `${P} Same Name` });
    expect(a.slug).toBe(`${P}-same-name`);
    expect(b.slug).toBe(`${P}-same-name-2`);
  });
  it("falls back to a generated slug when no English name is slug-able", async () => {
    const r = await createEntity(editor, "glossary", { termMl: "പദം", termEn: "അറബി", shortMl: "അർത്ഥം" });
    expect(r).toMatchObject({ ok: true });
    const slug = (r as { slug: string }).slug;
    expect(slug).toMatch(/^glossary-[a-z0-9]+$/);
    await db.glossaryTerm.delete({ where: { slug } });
  });
  it("explicit duplicate slug is a field error; invalid slug rejected; update keeps slug when blank", async () => {
    const a = await mkEra({ slug: `${P}-explicit`, nameEn: `${P} Explicit` });
    expect(await createEntity(editor, "eras", era({ slug: `${P}-explicit` }))).toMatchObject({ ok: false, fieldErrors: { slug: "This slug is already in use" } });
    expect(await createEntity(editor, "eras", era({ slug: "Bad Slug!" }))).toMatchObject({ ok: false, fieldErrors: { slug: expect.any(String) } });
    const other = await mkEra({ nameEn: `${P} Other` });
    expect(await updateEntity(editor, "eras", other.id, era({ slug: `${P}-explicit` }))).toMatchObject({ ok: false, fieldErrors: { slug: expect.any(String) } });
    expect(await updateEntity(editor, "eras", a.id, era({ slug: "", nameEn: `${P} Renamed` }))).toMatchObject({ ok: true });
    expect((await db.era.findUniqueOrThrow({ where: { id: a.id } })).slug).toBe(`${P}-explicit`);
  });
});

describe("audit (FR-100)", () => {
  it("writes an audit row for create, update and delete with the actor", async () => {
    const r = await mkEra({ nameEn: `${P} Audited` });
    await updateEntity(editor, "eras", r.id, era({ nameEn: `${P} Audited`, introEn: "changed" }));
    await deleteEntity(editor, "eras", r.id);
    const rows = await db.auditLog.findMany({ where: { entity: "era", entityId: r.id }, orderBy: { createdAt: "asc" } });
    expect(rows.map((x) => x.action)).toEqual(["era.create", "era.update", "era.delete"]);
    expect(rows.every((x) => x.actorId === editor.id)).toBe(true);
    expect((rows[1].detail as { changed: string[] }).changed).toContain("introEn");
  });
  it("a refused write leaves no audit row", async () => {
    const before = await db.auditLog.count({ where: { actorId: translator.id, action: "era.create" } });
    await createEntity(translator, "eras", era());
    expect(await db.auditLog.count({ where: { actorId: translator.id, action: "era.create" } })).toBe(before);
  });
});

describe("delete is blocked when referenced (FR-84)", () => {
  it("lists what references the row, does not cascade, and works once links are removed", async () => {
    const e = await mkEra({ nameEn: `${P} Parent` });
    const t = await createEntity(editor, "topics", { eraId: e.id, nameMl: "വിഷയം", nameEn: `${P} Topic` });
    if (!t.ok) throw new Error("topic");
    const blocked = await deleteEntity(editor, "eras", e.id);
    expect(blocked).toMatchObject({ ok: false, code: "REFERENCED", blocked: [{ label: "topics", count: 1 }] });
    expect((blocked as { error: string }).error).toContain("1 topics");
    expect(await db.topic.count({ where: { id: t.id } })).toBe(1);
    expect(await db.era.count({ where: { id: e.id } })).toBe(1);
    expect(await deleteEntity(editor, "topics", t.id)).toMatchObject({ ok: true });
    expect(await deleteEntity(editor, "eras", e.id)).toMatchObject({ ok: true });
  });
  it("seeded people with articles cannot be deleted", async () => {
    const used = await db.articlePerson.findFirst();
    if (!used) return;
    expect(await deleteEntity(editor, "people", used.personId)).toMatchObject({ ok: false, code: "REFERENCED" });
  });
});

describe("event <-> people <-> timeline (FR-97)", () => {
  it("syncs people join rows and the timeline item", async () => {
    const e = await mkEra({ nameEn: `${P} EvEra` });
    const body = { nameMl: "സംഭവം", nameEn: `${P} Battle`, type: "BATTLE", eraId: e.id, yearHijri: "2", hijriMonth: "9", hijriDay: "17", peopleIds: [seedPersonId], inTimeline: true };
    const c = await createEntity(editor, "events", body);
    if (!c.ok) throw new Error(JSON.stringify(c));
    expect(await db.eventPerson.count({ where: { eventId: c.id } })).toBe(1);
    expect(await db.timelineItem.findFirstOrThrow({ where: { eventId: c.id } })).toMatchObject({ eraId: e.id, yearHijri: 2, type: "BATTLE" });
    expect(await getEntity(editor, "events", c.id)).toMatchObject({ ok: true, values: { inTimeline: true, peopleIds: [seedPersonId], hijriMonth: "9" } });

    expect(await updateEntity(editor, "events", c.id, { ...body, type: "TREATY", yearHijri: "3" })).toMatchObject({ ok: true });
    expect(await db.timelineItem.count({ where: { eventId: c.id } })).toBe(1);
    expect(await db.timelineItem.findFirstOrThrow({ where: { eventId: c.id } })).toMatchObject({ type: "TREATY", yearHijri: 3 });

    expect(await updateEntity(editor, "events", c.id, { ...body, inTimeline: false, peopleIds: [] })).toMatchObject({ ok: true });
    expect(await db.timelineItem.count({ where: { eventId: c.id } })).toBe(0);
    expect(await db.eventPerson.count({ where: { eventId: c.id } })).toBe(0);
  });
  it("inTimeline needs an era; a missing person is a validation error not a crash", async () => {
    const base = { nameMl: "സംഭവം", nameEn: `${P} NoEra`, type: "OTHER" };
    expect(await createEntity(editor, "events", { ...base, inTimeline: true })).toMatchObject({ ok: false, fieldErrors: { inTimeline: expect.any(String) } });
    expect(await createEntity(editor, "events", { ...base, peopleIds: ["does-not-exist"] })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await db.event.count({ where: { nameEn: `${P} NoEra` } })).toBe(0);
  });
  it("deleting an event removes its own people links and timeline item", async () => {
    const e = await mkEra({ nameEn: `${P} DelEra` });
    const c = await createEntity(editor, "events", { nameMl: "സംഭവം", nameEn: `${P} Del`, type: "OTHER", eraId: e.id, peopleIds: [seedPersonId], inTimeline: true });
    if (!c.ok) throw new Error("event");
    expect(await deleteEntity(editor, "events", c.id)).toMatchObject({ ok: true });
    expect(await db.timelineItem.count({ where: { eventId: c.id } })).toBe(0);
    expect(await db.eventPerson.count({ where: { eventId: c.id } })).toBe(0);
  });
  it("standalone timeline item needs a title or event", async () => {
    const e = await mkEra({ nameEn: `${P} TlEra` });
    expect(await createEntity(editor, "timeline", { eraId: e.id, type: "OTHER" })).toMatchObject({ ok: false, fieldErrors: { titleMl: expect.any(String) } });
    expect(await createEntity(editor, "timeline", { eraId: e.id, type: "OTHER", titleMl: "x", titleEn: `${P} item` })).toMatchObject({ ok: true });
  });
});

describe("people relations and teachers", () => {
  it("stores relations / teachers and rejects self links", async () => {
    const mk = async (n: string) => {
      const r = await createEntity(editor, "people", { nameMl: "വ്യക്തി", nameEn: `${P} ${n}`, category: "SCHOLAR", alternateNames: ["Variant A", " Variant A ", "Variant B"] });
      if (!r.ok) throw new Error(JSON.stringify(r));
      return r.id;
    };
    const a = await mk("A"), b = await mk("B");
    const base = { nameMl: "വ്യക്തി", nameEn: `${P} A`, category: "SCHOLAR", alternateNames: ["Variant A", " Variant A ", "Variant B"] };
    expect(await updateEntity(editor, "people", a, { ...base, teacherIds: [a] })).toMatchObject({ ok: false, fieldErrors: { teacherIds: expect.any(String) } });
    expect(await updateEntity(editor, "people", a, { ...base, relations: [{ toId: a, kind: "SIBLING" }] })).toMatchObject({ ok: false, fieldErrors: { relations: expect.any(String) } });
    expect(await updateEntity(editor, "people", a, { ...base, teacherIds: [b], relations: [{ toId: b, kind: "FATHER", noteEn: "n" }] })).toMatchObject({ ok: true });
    expect(await db.personTeacher.count({ where: { studentId: a, teacherId: b } })).toBe(1);
    expect(await getEntity(editor, "people", a)).toMatchObject({ values: { teacherIds: [b], relations: [{ toId: b, kind: "FATHER", noteEn: "n" }] } });
    expect((await db.person.findUniqueOrThrow({ where: { id: a } })).alternateNames).toEqual(["Variant A", "Variant B"]);
    expect(await deleteEntity(editor, "people", b)).toMatchObject({ ok: false, code: "REFERENCED" }); // a's relation points at b
    const found = await listEntities(editor, "people", { q: "Variant B" });
    expect((found as { rows: { id: string }[] }).rows.map((r) => r.id)).toContain(a);
    await db.personRelation.deleteMany({ where: { fromId: a } });
    await db.personTeacher.deleteMany({ where: { studentId: a } });
  });
});

describe("maps: markers and routes (FR-98)", () => {
  it("validates and stores markers/routes, links to place, and blocks deleting a map that has children", async () => {
    const m = await createEntity(editor, "maps", { nameMl: "ഭൂപടം", nameEn: `${P} Map`, centerLat: "25", centerLng: "45", zoom: "4" });
    if (!m.ok) throw new Error(JSON.stringify(m));
    expect(await createEntity(editor, "maps", { nameMl: "x", nameEn: `${P} Bad`, centerLat: "95", centerLng: "45", zoom: "4" })).toMatchObject({ ok: false, fieldErrors: { centerLat: expect.any(String) } });
    expect(await saveMarker(translator, m.id, null, { labelMl: `${P} m`, lat: "1", lng: "1" })).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await saveMarker(editor, m.id, null, { labelMl: `${P} m`, lat: "100", lng: "1" })).toMatchObject({ ok: false, fieldErrors: { lat: expect.any(String) } });
    const place = await db.place.findFirstOrThrow();
    const mk = await saveMarker(editor, m.id, null, { labelMl: `${P} m`, lat: "21.4", lng: "39.8", placeId: place.id });
    expect(mk).toMatchObject({ ok: true });
    const bad = (path: string) => saveRoute(editor, m.id, null, { nameMl: `${P} r`, kind: "hijra", path });
    for (const p of ["nope", "[]", "[[1,2]]", "[[1,2],[3]]", "[[91,2],[3,4]]", "[[1,181],[3,4]]", '[["a",2],[3,4]]']) expect(await bad(p)).toMatchObject({ ok: false, fieldErrors: { path: expect.any(String) } });
    const rt = await bad("[[24.47,39.61],[21.42,39.83]]");
    expect(rt).toMatchObject({ ok: true });
    expect(await listMapChildren(editor, m.id)).toMatchObject({ ok: true, markers: [{ placeId: place.id }], routes: [{ path: [[24.47, 39.61], [21.42, 39.83]] }] });
    expect(await deleteEntity(editor, "maps", m.id)).toMatchObject({ ok: false, code: "REFERENCED" });
    expect(await deleteMarker(editor, m.id, (mk as { id: string }).id)).toMatchObject({ ok: true });
    expect(await deleteRoute(editor, m.id, (rt as { id: string }).id)).toMatchObject({ ok: true });
    expect(await deleteEntity(editor, "maps", m.id)).toMatchObject({ ok: true });
    expect(await db.auditLog.count({ where: { entity: "MapMarker", action: { in: ["map.marker.create", "map.marker.delete"] }, actorId: editor.id } })).toBeGreaterThanOrEqual(2);
  });
});

describe("list", () => {
  it("searches, filters, sorts and paginates; ignores unknown sort columns", async () => {
    await mkEra({ nameEn: `${P} ListA`, published: false });
    expect(await listEntities(editor, "eras", { q: `${P} ListA`, filters: { published: "false" }, sort: "nameEn", dir: "desc" })).toMatchObject({ ok: true, total: 1, page: 1, pages: 1 });
    expect(await listEntities(editor, "eras", { q: `${P} ListA`, filters: { published: "true" } })).toMatchObject({ total: 0 });
    const all = await listEntities(editor, "eras", { page: 999, sort: "bogus; DROP TABLE" });
    expect(all).toMatchObject({ ok: true });
    expect((all as unknown as { rows: unknown[] }).rows.length).toBeLessThanOrEqual(20);
  });
});
