import { z } from "zod";

// Reader / notification / accessibility preferences stored on User.settings (FR-71/72/106, FR-63/64, FR-62, FR-74, NFR-12).
export const settingsSchema = z.object({
  theme: z.enum(["system", "light", "sepia", "dark"]).default("system"),
  fontSize: z.number().int().min(0).max(4).default(2),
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
export type UserSettings = z.infer<typeof settingsSchema>;
