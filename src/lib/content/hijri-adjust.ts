import "server-only";
import { clampAdj } from "@/components/calendar/month";
import { getViewerSettings } from "@/server/viewer-settings";
import { getAppSettings } from "./settings";

/** Days to shift the Hijri date for whoever is viewing: the CMS value plus their own setting (never more than 2 either way). */
export async function getHijriAdjust(): Promise<number> {
  const [app, own] = await Promise.all([getAppSettings(), getViewerSettings()]);
  return clampAdj(app.hijriAdjustDays + own.hijriAdjust);
}
