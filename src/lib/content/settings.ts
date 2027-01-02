import "server-only";
import { cache } from "react";
import { z } from "zod";
import { db } from "@/lib/db";
import { shared } from "./shared-cache";

// App-wide settings stored in AppSetting (key -> JSON). Missing/invalid rows fall back to safe defaults.
export const bannerSchema = z.object({ ml: z.string().trim().max(300), en: z.string().trim().max(300) });

export const SETTING_SCHEMAS = {
  hijriAdjustDays: z.number().int().min(-2).max(2),
  featureMaps: z.boolean(),
  featureQuizzes: z.boolean(),
  featureDonations: z.boolean(),
  featureLeaderboard: z.boolean(),
  featureOfflineDownloads: z.boolean(),
  maintenanceBanner: bannerSchema,
} as const;

export type SettingKey = keyof typeof SETTING_SCHEMAS;
export type AppSettings = { [K in SettingKey]: z.infer<(typeof SETTING_SCHEMAS)[K]> };

export const SETTING_KEYS = Object.keys(SETTING_SCHEMAS) as SettingKey[];
export const isSettingKey = (k: string): k is SettingKey => (SETTING_KEYS as string[]).includes(k);

export const SETTING_DEFAULTS: AppSettings = {
  hijriAdjustDays: 0,
  featureMaps: true,
  featureQuizzes: true,
  featureDonations: true,
  featureLeaderboard: true,
  featureOfflineDownloads: true,
  maintenanceBanner: { ml: "", en: "" },
};

/** Pure: merge stored rows over defaults, ignoring unknown keys and invalid values. */
export function resolveSettings(rows: { key: string; value: unknown }[]): AppSettings {
  const out: AppSettings = { ...SETTING_DEFAULTS, maintenanceBanner: { ...SETTING_DEFAULTS.maintenanceBanner } };
  for (const r of rows) {
    if (!isSettingKey(r.key)) continue;
    const p = SETTING_SCHEMAS[r.key].safeParse(r.value);
    if (p.success) (out as Record<string, unknown>)[r.key] = p.data;
  }
  return out;
}

const settingRows = shared("appSettings", () => db.appSetting.findMany({ select: { key: true, value: true } }));

/** Read all settings once per request. Never throws: a DB problem yields the safe defaults. */
export const getAppSettings = cache(async (): Promise<AppSettings> => {
  try {
    return resolveSettings(await settingRows());
  } catch {
    return SETTING_DEFAULTS;
  }
});
