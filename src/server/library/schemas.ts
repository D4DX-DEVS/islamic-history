import { z } from "zod";

export const HIGHLIGHT_COLORS = ["amber", "green", "blue", "pink"] as const;
export const LIMITS = { text: 2000, note: 2000, listName: 80, maxLists: 50, maxItemsPerList: 500, maxHighlightsPerArticle: 500, blockId: 100, slug: 200 } as const;

const slug = z.string().trim().min(1).max(LIMITS.slug);
const id = z.string().trim().min(1).max(64);
const offset = z.number().int().min(0).max(1_000_000);

export const highlightCreateSchema = z.object({
  slug,
  lang: z.enum(["ml", "en"]),
  text: z.string().min(1).max(LIMITS.text),
  blockId: z.string().trim().min(1).max(LIMITS.blockId),
  startOffset: offset,
  endOffset: offset,
  color: z.enum(HIGHLIGHT_COLORS).default("amber"),
  note: z.string().max(LIMITS.note).nullish(),
}).refine((v) => v.endOffset > v.startOffset, { message: "end must be after start" })
  .refine((v) => v.endOffset - v.startOffset <= LIMITS.text * 2, { message: "range too long" });

export const highlightUpdateSchema = z.object({
  id,
  note: z.string().max(LIMITS.note).nullable().optional(),
  color: z.enum(HIGHLIGHT_COLORS).optional(),
});
export const idSchema = z.object({ id });
export const listNameSchema = z.string().trim().min(1).max(LIMITS.listName);
export const slugSchema = z.object({ slug });
export const progressSchema = z.object({ slug, percent: z.number().min(0).max(100) });
