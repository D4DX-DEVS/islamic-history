import "server-only";
import type { AdminRole, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { Capability } from "@/lib/rbac";
import { getAdminActor } from "../session";

// Shared plumbing for every CMS server action: authenticate + authorise + audit. Never skip it.
export type CmsActor = { id: string; role: AdminRole };
export type CmsOk<T = object> = { ok: true } & T;
export type CmsFail = { ok: false; code: string; error: string };
export type CmsResult<T = object> = CmsOk<T> | CmsFail;

export const cmsFail = (code: string, error: string): CmsFail => ({ ok: false, code, error });

/**
 * Runs `fn` only for a signed-in CMS user (2FA done, role in DB, session < 12 h) holding `cap`.
 * Otherwise returns { ok:false, code:"FORBIDDEN" } — actions never throw redirects.
 * Pass `cap = null` for "any CMS user".
 */
export async function withAdmin<T>(cap: Capability | null, fn: (actor: CmsActor) => Promise<CmsResult<T>>): Promise<CmsResult<T>> {
  const actor = await getAdminActor(cap ?? undefined);
  if (!actor) return cmsFail("FORBIDDEN", "You do not have permission to do that (or your session expired).");
  try {
    return await fn(actor);
  } catch (e) {
    console.error("CMS action failed", e);
    return cmsFail("SERVER", "Something went wrong. Please try again.");
  }
}

/** Append an audit record (FR-100). Use the form `entity.verb`, e.g. `person.update`. */
export async function writeAudit(actor: CmsActor | { id: null }, action: string, entity: string, entityId?: string | null, detail?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { actorId: actor.id, action, entity, entityId: entityId ?? null, detail } });
}
