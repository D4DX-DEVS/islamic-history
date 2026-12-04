import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { can } from "@/lib/rbac";
import { isSettingKey, resolveSettings, SETTING_KEYS, SETTING_SCHEMAS, type AppSettings, type SettingKey } from "@/lib/content/settings";
import type { CmsActor, CmsResult } from "./guard";

// Core logic (no Next imports). Actions wrap these with withAdmin("settings.manage").
const fail = (code: string, error: string): CmsResult<never> => ({ ok: false, code, error });

export const SETTING_META: Record<SettingKey, { label: string; description: string }> = {
  hijriAdjustDays: { label: "Hijri date adjustment", description: "Days (-2 to +2) added to the calculated Hijri date, to follow the local moon sighting. Used as the default on the calendar, On this day and home pages when a visitor has not chosen one." },
  featureMaps: { label: "Maps", description: "Switch for the interactive maps feature." },
  featureQuizzes: { label: "Quizzes", description: "Switch for quizzes and learning-path assessments." },
  featureDonations: { label: "Donations", description: "Switch for the donation page and prompts." },
  featureLeaderboard: { label: "Leaderboard", description: "Switch for the public quiz leaderboard." },
  featureOfflineDownloads: { label: "Offline downloads", description: "Switch for downloading articles for offline reading." },
  maintenanceBanner: { label: "Maintenance banner", description: "Short notice (Malayalam and English). Leave both empty to show nothing." },
};

export type SettingRow = { key: SettingKey; value: AppSettings[SettingKey]; changedBy: string | null; changedAt: Date | null };

export async function getSettingsForAdmin(actor: CmsActor): Promise<CmsResult<{ rows: SettingRow[] }>> {
  if (!can(actor.role, "settings.manage")) return fail("FORBIDDEN", "Only a Super Admin can view settings.");
  const settings = resolveSettings(await db.appSetting.findMany());
  const logs = await db.auditLog.findMany({
    where: { action: "setting.update", entity: "setting" },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true, email: true } } },
  });
  const rows = SETTING_KEYS.map((key) => {
    const l = logs.find((x) => x.entityId === key);
    return { key, value: settings[key], changedBy: l ? (l.actor?.name || l.actor?.email || "Unknown user") : null, changedAt: l?.createdAt ?? null };
  });
  return { ok: true, rows };
}

export async function updateSetting(actor: CmsActor, key: string, value: unknown): Promise<CmsResult<{ value: unknown }>> {
  if (!can(actor.role, "settings.manage")) return fail("FORBIDDEN", "Only a Super Admin can change settings.");
  if (!isSettingKey(key)) return fail("VALIDATION", "Unknown setting.");
  const p = (SETTING_SCHEMAS[key] as z.ZodType<Prisma.InputJsonValue>).safeParse(value);
  if (!p.success) return fail("VALIDATION", p.error.issues[0]?.message ?? "Invalid value.");
  const prev = await db.appSetting.findUnique({ where: { key } });
  await db.appSetting.upsert({ where: { key }, create: { key, value: p.data }, update: { value: p.data } });
  await db.auditLog.create({ data: { actorId: actor.id, action: "setting.update", entity: "setting", entityId: key, detail: { from: (prev?.value ?? null) as Prisma.InputJsonValue, to: p.data } } });
  return { ok: true, value: p.data };
}
