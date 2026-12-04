// Nested editors for a map: markers and routes (FR-98). Same rules as the generic engine: cap + Zod + audit.
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { cmsFail, writeAudit, type CmsActor } from "../guard";
import { markerFields, routeFields } from "./entities";
import { parseInput } from "./schema";
import type { Opt } from "./types";
import type { CrudResult } from "./service";

export type MarkerRow = { id: string; labelMl: string; labelEn: string | null; lat: number; lng: number; eventId: string | null; placeId: string | null };
export type RouteRow = { id: string; nameMl: string; nameEn: string | null; kind: string; path: [number, number][] };

const forbidden = () => cmsFail("FORBIDDEN", "You do not have permission to do that.");
const invalid = (fieldErrors: Record<string, string>) => ({ ...cmsFail("VALIDATION", "Please fix the highlighted fields."), fieldErrors });

export async function listMapChildren(actor: CmsActor, mapId: string): Promise<CrudResult<{ markers: MarkerRow[]; routes: RouteRow[]; events: Opt[]; places: Opt[] }>> {
  const map = await db.historicalMap.findUnique({ where: { id: mapId }, select: { id: true } });
  if (!map) return cmsFail("NOT_FOUND", "Map not found.");
  const [markers, routes, events, places] = await Promise.all([
    db.mapMarker.findMany({ where: { mapId }, orderBy: { id: "asc" } }),
    db.mapRoute.findMany({ where: { mapId }, orderBy: { id: "asc" } }),
    db.event.findMany({ select: { id: true, nameEn: true }, orderBy: { nameEn: "asc" }, take: 1000 }),
    db.place.findMany({ select: { id: true, nameEn: true }, orderBy: { nameEn: "asc" }, take: 1000 }),
  ]);
  return {
    ok: true, markers, routes: routes.map((r) => ({ ...r, path: r.path as [number, number][] })),
    events: events.map((e) => ({ value: e.id, label: e.nameEn })), places: places.map((p) => ({ value: p.id, label: p.nameEn })),
  };
}

export async function saveMarker(actor: CmsActor, mapId: string, id: string | null, input: unknown): Promise<CrudResult<{ id: string }>> {
  const isNew = !id;
  if (!can(actor.role, "entity.edit")) return forbidden();
  if (!(await db.historicalMap.findUnique({ where: { id: mapId }, select: { id: true } }))) return cmsFail("NOT_FOUND", "Map not found.");
  const p = parseInput(markerFields, input);
  if (!p.ok) return invalid(p.fieldErrors);
  const d = p.data as { labelMl: string; labelEn: string | null; lat: number; lng: number; eventId: string | null; placeId: string | null };
  const data = { labelMl: d.labelMl, labelEn: d.labelEn, lat: d.lat, lng: d.lng, eventId: d.eventId, placeId: d.placeId };
  try {
    if (id) {
      if (!(await db.mapMarker.findFirst({ where: { id, mapId } }))) return cmsFail("NOT_FOUND", "Marker not found.");
      await db.mapMarker.update({ where: { id }, data });
    } else id = (await db.mapMarker.create({ data: { ...data, mapId } })).id;
  } catch { return invalid({ eventId: "A linked event or place no longer exists" }); }
  await writeAudit(actor, isNew ? "map.marker.create" : "map.marker.update", "MapMarker", id, { mapId, label: data.labelMl });
  return { ok: true, id };
}

export async function deleteMarker(actor: CmsActor, mapId: string, id: string): Promise<CrudResult<{ id: string }>> {
  if (!can(actor.role, "entity.edit")) return forbidden();
  const r = await db.mapMarker.deleteMany({ where: { id, mapId } });
  if (!r.count) return cmsFail("NOT_FOUND", "Marker not found.");
  await writeAudit(actor, "map.marker.delete", "MapMarker", id, { mapId });
  return { ok: true, id };
}

export async function saveRoute(actor: CmsActor, mapId: string, id: string | null, input: unknown): Promise<CrudResult<{ id: string }>> {
  const isNew = !id;
  if (!can(actor.role, "entity.edit")) return forbidden();
  if (!(await db.historicalMap.findUnique({ where: { id: mapId }, select: { id: true } }))) return cmsFail("NOT_FOUND", "Map not found.");
  const p = parseInput(routeFields, input);
  if (!p.ok) return invalid(p.fieldErrors);
  const d = p.data as { nameMl: string; nameEn: string | null; kind: string; path: [number, number][] };
  const data = { nameMl: d.nameMl, nameEn: d.nameEn, kind: d.kind, path: d.path };
  if (id) {
    if (!(await db.mapRoute.findFirst({ where: { id, mapId } }))) return cmsFail("NOT_FOUND", "Route not found.");
    await db.mapRoute.update({ where: { id }, data });
  } else id = (await db.mapRoute.create({ data: { ...data, mapId } })).id;
  await writeAudit(actor, isNew ? "map.route.create" : "map.route.update", "MapRoute", id, { mapId, name: data.nameMl, points: data.path.length });
  return { ok: true, id };
}

export async function deleteRoute(actor: CmsActor, mapId: string, id: string): Promise<CrudResult<{ id: string }>> {
  if (!can(actor.role, "entity.edit")) return forbidden();
  const r = await db.mapRoute.deleteMany({ where: { id, mapId } });
  if (!r.count) return cmsFail("NOT_FOUND", "Route not found.");
  await writeAudit(actor, "map.route.delete", "MapRoute", id, { mapId });
  return { ok: true, id };
}
