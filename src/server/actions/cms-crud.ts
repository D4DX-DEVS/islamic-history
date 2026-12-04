"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cmsFail, withAdmin, type CmsResult } from "../cms/guard";
import { getEntityDef } from "../cms/crud/entities";
import { createEntity, deleteEntity, updateEntity } from "../cms/crud/service";
import { deleteMarker, deleteRoute, saveMarker, saveRoute } from "../cms/crud/children";

// Thin wrappers: authentication + capability via withAdmin, everything else lives in the testable core.
const id = z.string().min(1).max(64);
const bad = () => cmsFail("VALIDATION", "Invalid request.");
const refresh = (key: string) => { revalidatePath(`/admin/${key}`); revalidatePath("/", "layout"); };

export async function createEntityAction(key: string, input: unknown): Promise<CmsResult<{ id: string }>> {
  const def = getEntityDef(String(key));
  if (!def) return cmsFail("NOT_FOUND", "Unknown entity.");
  return withAdmin(def.cap, async (actor) => { const r = await createEntity(actor, def.key, input); if (r.ok) refresh(def.key); return r; });
}

export async function updateEntityAction(key: string, rowId: string, input: unknown): Promise<CmsResult<{ id: string }>> {
  const def = getEntityDef(String(key));
  if (!def) return cmsFail("NOT_FOUND", "Unknown entity.");
  if (!id.safeParse(rowId).success) return bad();
  return withAdmin(def.cap, async (actor) => { const r = await updateEntity(actor, def.key, rowId, input); if (r.ok) refresh(def.key); return r; });
}

export async function deleteEntityAction(key: string, rowId: string): Promise<CmsResult<{ id: string }>> {
  const def = getEntityDef(String(key));
  if (!def) return cmsFail("NOT_FOUND", "Unknown entity.");
  if (!id.safeParse(rowId).success) return bad();
  return withAdmin(def.cap, async (actor) => { const r = await deleteEntity(actor, def.key, rowId); if (r.ok) refresh(def.key); return r; });
}

type ChildOp = "marker" | "route";
export async function saveMapChildAction(op: ChildOp, mapId: string, childId: string | null, input: unknown): Promise<CmsResult<{ id: string }>> {
  if (!id.safeParse(mapId).success || (childId !== null && !id.safeParse(childId).success)) return bad();
  return withAdmin("entity.edit", async (actor) => {
    const r = op === "marker" ? await saveMarker(actor, mapId, childId, input) : op === "route" ? await saveRoute(actor, mapId, childId, input) : cmsFail("VALIDATION", "Invalid request.");
    if (r.ok) revalidatePath(`/admin/maps/${mapId}`);
    return r;
  });
}

export async function deleteMapChildAction(op: ChildOp, mapId: string, childId: string): Promise<CmsResult<{ id: string }>> {
  if (!id.safeParse(mapId).success || !id.safeParse(childId).success) return bad();
  return withAdmin("entity.edit", async (actor) => {
    const r = op === "marker" ? await deleteMarker(actor, mapId, childId) : op === "route" ? await deleteRoute(actor, mapId, childId) : cmsFail("VALIDATION", "Invalid request.");
    if (r.ok) revalidatePath(`/admin/maps/${mapId}`);
    return r;
  });
}
