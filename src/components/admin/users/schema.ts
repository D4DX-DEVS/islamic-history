import { z } from "zod";

export const CMS_ROLES = ["SUPER_ADMIN", "CONTENT_EDITOR", "TRANSLATOR", "SCHOLARLY_REVIEWER", "PUBLISHER"] as const;
export type CmsRole = (typeof CMS_ROLES)[number];
export const ROLE_LABEL: Record<CmsRole, string> = {
  SUPER_ADMIN: "Super Admin", CONTENT_EDITOR: "Content Editor", TRANSLATOR: "Translator", SCHOLARLY_REVIEWER: "Scholarly Reviewer", PUBLISHER: "Publisher",
};

export const createCmsUserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  name: z.string().trim().max(60),
  role: z.enum(CMS_ROLES),
});
export type CreateCmsUserInput = z.infer<typeof createCmsUserSchema>;

export const roleChangeSchema = z.object({ role: z.enum([...CMS_ROLES, "NONE"]) });
export const resetTwoFactorSchema = z.object({ password: z.string().min(1, "Enter your own password to confirm").max(200) });
