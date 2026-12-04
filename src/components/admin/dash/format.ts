import type { ArticleStatus } from "@prisma/client";

export const STATUS_LABEL: Record<ArticleStatus, string> = {
  DRAFT: "Draft", IN_TRANSLATION: "In Translation", IN_REVIEW: "In Review", CHANGES_REQUESTED: "Changes Requested", APPROVED: "Approved", PUBLISHED: "Published", ARCHIVED: "Archived",
};
export const REPORT_STATUS_LABEL = { NEW: "New", ASSIGNED: "Assigned", IN_PROGRESS: "In progress", FIXED: "Fixed", CLOSED: "Closed" } as const;
export const KIND_LABEL = {
  ERROR_FACT: "Factual error", ERROR_SPELLING: "Spelling", ERROR_TRANSLATION: "Translation", ERROR_MEDIA: "Media", TOPIC_SUGGESTION: "Topic suggestion", GENERAL: "General message",
} as const;

export const fmtDateTime = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(d);
export const fmtNum = (n: number) => new Intl.NumberFormat("en-IN").format(n);
export const fmtInr = (n: number) => `₹${fmtNum(n)}`;

/** Build a query string from defined, non-empty params. */
export function qs(params: Record<string, string | number | undefined | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
}
