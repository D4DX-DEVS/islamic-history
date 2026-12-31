import { z } from "zod";
import type { ReaderSettings } from "@/lib/reader-settings";

// Mirror of `settingsSchema` in src/server/actions/account.ts. It is duplicated here on purpose: that file is
// a "use server" module, which may only export async functions, so the schema cannot be imported at runtime.
const stored = z.object({
  theme: z.enum(["light", "sepia", "dark"]).catch("light"), // "system" (an option removed later) and no choice both mean light
  fontSize: z.number().int().min(0).max(4).default(1),
  lineSpacing: z.number().int().min(0).max(2).default(1),
  malayalamFont: z.enum(["serif", "sans"]).default("serif"),
  notifyDailyStory: z.boolean().default(true),
  notifyOnThisDay: z.boolean().default(true),
  notifyTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default("07:00"),
  hijriAdjust: z.number().int().min(-2).max(2).default(0),
  dataSaver: z.boolean().default(false),
  simpleMode: z.boolean().default(false),
  analyticsOptOut: z.boolean().default(false),
});

export type StoredSettings = z.output<typeof stored>;

/** The account's text settings in the article reader's terms. */
export const readerDefaults = (s: StoredSettings): Omit<ReaderSettings, "theme"> => ({
  fontStep: s.fontSize, lineStep: s.lineSpacing, mlFont: s.malayalamFont === "sans" ? "anek" : "serif",
});

/** Parses whatever is in user.settings (null, partial, or junk) into a full settings object with defaults. */
export function parseSettings(raw: unknown): StoredSettings {
  const r = stored.safeParse(raw && typeof raw === "object" ? raw : {});
  return r.success ? r.data : stored.parse({});
}
