import "server-only";
import { getAppSettings } from "@/lib/content/settings";

export type Flags = { featureMaps: boolean; featureQuizzes: boolean; featureDonations: boolean; featureLeaderboard: boolean; featureOfflineDownloads: boolean };

/** Pure: anything not exactly `false` is on (unset => default true). */
export function pickFlags(s: Partial<Record<keyof Flags, unknown>>): Flags {
  const on = (v: unknown) => v !== false;
  return {
    featureMaps: on(s.featureMaps), featureQuizzes: on(s.featureQuizzes), featureDonations: on(s.featureDonations),
    featureLeaderboard: on(s.featureLeaderboard), featureOfflineDownloads: on(s.featureOfflineDownloads),
  };
}

export async function getFlags(): Promise<Flags> {
  return pickFlags(await getAppSettings());
}
