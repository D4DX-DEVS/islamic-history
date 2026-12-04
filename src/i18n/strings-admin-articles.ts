// English-only CMS strings for the articles module.
import type { ArticleStatus, TranslationStatus } from "@prisma/client";
import type { BlockType } from "@/lib/blocks";

export const STATUS_LABEL: Record<ArticleStatus, string> = {
  DRAFT: "Draft", IN_TRANSLATION: "In translation", IN_REVIEW: "In review", CHANGES_REQUESTED: "Changes requested", APPROVED: "Approved", PUBLISHED: "Published", ARCHIVED: "Archived",
};
export const STATUS_TONE: Record<ArticleStatus, "neutral" | "info" | "amber" | "danger" | "success" | "brand"> = {
  DRAFT: "neutral", IN_TRANSLATION: "info", IN_REVIEW: "amber", CHANGES_REQUESTED: "danger", APPROVED: "success", PUBLISHED: "brand", ARCHIVED: "neutral",
};
export const TRANSLATION_LABEL: Record<TranslationStatus, string> = { NOT_STARTED: "Not started", IN_PROGRESS: "In progress", DONE: "Done" };

export const BLOCK_LABEL: Record<BlockType, string> = {
  heading: "Heading", paragraph: "Paragraph", list: "List", quote: "Quote", quran: "Quran verse", hadith: "Hadith", image: "Image", gallery: "Gallery",
  audio: "Audio", video: "Video", table: "Table", map: "Map embed", timeline: "Timeline embed", reference: "Source citation", entity: "Linked person / event / place",
};

export const ACTION_LABEL: Partial<Record<ArticleStatus, string>> = {
  IN_TRANSLATION: "Send to translation", IN_REVIEW: "Submit for review", CHANGES_REQUESTED: "Request changes", APPROVED: "Approve", PUBLISHED: "Publish now", ARCHIVED: "Archive", DRAFT: "Move back to Draft",
};

export const ERROR_HINT: Record<string, string> = {
  MISSING_SOURCES: "Approval blocked: add at least one source reference to this article first (Details tab, Sources).",
  NOT_APPROVED: "Content must be approved by a reviewer first.",
  COMMENT_REQUIRED: "Write a comment explaining what needs to change.",
  MISSING_CONTENT: "A Malayalam title and body are required before review.",
  NOT_EDITABLE: "This article is not editable in its current status.",
  CONFLICT: "Someone else saved a newer version.",
};

/** Statuses in which article content can be edited (mirrors src/server/article-workflow.ts). */
export const EDITABLE_STATUSES: ArticleStatus[] = ["DRAFT", "IN_TRANSLATION", "CHANGES_REQUESTED"];
