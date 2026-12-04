// Server-side hooks for virtual fields that are not plain join tables (timeline sync, person relations).
import { delegate, type Client } from "./delegate";

export type Hook = {
  load?: (c: Client, id: string) => Promise<Record<string, unknown>>;
  save?: (c: Client, id: string, data: Record<string, unknown>) => Promise<void>;
  createData?: (actorId: string) => Record<string, unknown>;
  check?: (id: string | null, data: Record<string, unknown>) => Record<string, string | undefined>;
};

const eventHook: Hook = {
  async load(c, id) {
    return { inTimeline: (await delegate(c, "timelineItem").count({ where: { eventId: id } })) > 0 };
  },
  // FR-97: the timeline item mirrors the event's dates / type / era and is created or removed with the toggle.
  async save(c, id, d) {
    const t = delegate(c, "timelineItem");
    if (!d.inTimeline) { await t.deleteMany({ where: { eventId: id } }); return; }
    const sync = { eraId: d.eraId as string, yearHijri: d.yearHijri ?? null, yearGreg: d.yearGreg ?? null, type: d.type, region: d.region ?? null };
    const existing = await t.findFirst({ where: { eventId: id } });
    if (existing) await t.update({ where: { id: existing.id }, data: sync });
    else await t.create({ data: { eventId: id, ...sync, sortOrder: typeof d.yearHijri === "number" ? Math.max(0, d.yearHijri) : 0 } });
  },
};

type Rel = { toId: string; kind: string; noteMl: string | null; noteEn: string | null };
const personHook: Hook = {
  async load(c, id) {
    const rows = await delegate(c, "personRelation").findMany({ where: { fromId: id }, orderBy: { id: "asc" } });
    return { relations: rows.map((r) => ({ toId: r.toId, kind: r.kind, noteMl: r.noteMl ?? "", noteEn: r.noteEn ?? "" })) };
  },
  async save(c, id, d) {
    const seen = new Set<string>();
    const rels = ((d.relations as Rel[]) ?? []).filter((r) => (seen.has(r.toId + r.kind) ? false : (seen.add(r.toId + r.kind), true)));
    const t = delegate(c, "personRelation");
    await t.deleteMany({ where: { fromId: id } });
    if (rels.length) await t.createMany({ data: rels.map((r) => ({ fromId: id, toId: r.toId, kind: r.kind, noteMl: r.noteMl, noteEn: r.noteEn })) });
  },
  check(id, d) {
    return id && ((d.relations as Rel[]) ?? []).some((r) => r.toId === id) ? { relations: "A person cannot be related to themselves" } : {};
  },
};

const notificationHook: Hook = { createData: (actorId) => ({ createdById: actorId }) };

export const HOOKS: Record<string, Hook> = { event: eventHook, person: personHook, notification: notificationHook };
