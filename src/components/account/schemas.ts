import { z } from "zod";
import { emailSchema, passwordSchema } from "@/lib/auth-schemas";

// Messages are translation KEYS (see AcctStrings.keys); render them with keyText().
export const signInSchema = z.object({ email: emailSchema, password: z.string().min(1, "required").max(128) });
export const phoneSchema = z.object({ phone: z.string().trim().min(1, "required").max(20) });
export const otpSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "code_format") });
export const signUpSchema = z.object({
  name: z.string().trim().refine((s) => s === "" || (s.length >= 2 && s.length <= 60), "name_short"),
  email: emailSchema,
  password: passwordSchema,
});
export const profileSchema = z.object({
  name: z.string().trim().min(2, "name_short").max(60, "name_short"),
  language: z.enum(["ml", "en"]),
});
export const readerSchema = z.object({
  theme: z.enum(["system", "light", "sepia", "dark"]),
  fontSize: z.coerce.number().int().min(0).max(4),
  lineSpacing: z.coerce.number().int().min(0).max(2),
  malayalamFont: z.enum(["serif", "sans"]),
  notifyDailyStory: z.boolean(),
  notifyOnThisDay: z.boolean(),
  notifyTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time_format"),
  hijriAdjust: z.coerce.number().int().min(-2).max(2),
  dataSaver: z.boolean(),
  simpleMode: z.boolean(),
  analyticsOptOut: z.boolean(),
});
export type ReaderValues = z.output<typeof readerSchema>;
export const changePasswordSchema = z
  .object({ current: z.string().min(1, "required"), next: passwordSchema, confirm: z.string() })
  .refine((v) => v.next === v.confirm, { path: ["confirm"], message: "password_mismatch" });

// ── Legacy Step-4 exports, kept only because src/components/search/group.test.ts still imports them. ──
// Not used by any page; delete together with the "phone" and "settings" cases in that test.
import type { AccountStrings } from "@/i18n/strings-account";
type V = AccountStrings["validation"];
const legacyPhone = (s: string) => s.replace(/[\s-]/g, "");
export const makePhoneSchema = (v: V) =>
  z.object({ phone: z.string().min(1, v.required).refine((s) => /^\+[1-9]\d{7,14}$/.test(legacyPhone(s)), v.phone) });
export const makeSettingsSchema = (v: V) =>
  z.object({
    name: z.string().trim().refine((s) => s === "" || (s.length >= 2 && s.length <= 60), v.name),
    email: z.string().trim().refine((s) => s === "" || z.string().email().safeParse(s).success, v.email),
    fontSize: z.enum(["small", "medium", "large"]),
    articleView: z.enum(["short", "detailed"]),
    notifyDaily: z.boolean(),
    notifyOnThisDay: z.boolean(),
    notifyPath: z.boolean(),
    dataSaver: z.boolean(),
    simpleMode: z.boolean(),
    analytics: z.boolean(),
    hijriAdjust: z.coerce.number().int().min(-2).max(2),
  });
