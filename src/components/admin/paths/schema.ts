import { z } from "zod";

export const pathSchema = z.object({
  id: z.string().optional(),
  titleMl: z.string().trim().min(1, "Title (Malayalam) is required").max(200),
  titleEn: z.string().trim().max(200),
  descriptionMl: z.string().trim().max(2000),
  descriptionEn: z.string().trim().max(2000),
  certificate: z.boolean(),
  featured: z.boolean(),
  published: z.boolean(),
  items: z.array(z.object({ kind: z.enum(["article", "quiz"]), refId: z.string().min(1) })).max(100, "At most 100 items"),
});
export type PathInput = z.infer<typeof pathSchema>;
