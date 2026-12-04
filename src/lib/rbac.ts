import type { AdminRole } from "@prisma/client";

// Capability matrix for the 5 CMS roles (FRD §2.2). Enforced server-side; the UI only hides what a role cannot do.
export type Capability =
  | "article.edit.ml" | "article.edit.en" | "article.submit" | "article.review" | "article.publish" | "article.delete"
  | "entity.edit" | "media.manage" | "quiz.manage" | "notification.send" | "report.manage"
  | "user.manage" | "settings.manage" | "audit.view" | "analytics.view";

// Every CMS role can VIEW the dashboard, articles and content lists; the capabilities below gate changes and sensitive modules.
const M: Record<AdminRole, Capability[]> = {
  SUPER_ADMIN: ["article.edit.ml", "article.edit.en", "article.submit", "article.publish", "article.delete", "entity.edit", "media.manage", "quiz.manage", "notification.send", "report.manage", "user.manage", "settings.manage", "audit.view", "analytics.view"],
  CONTENT_EDITOR: ["article.edit.ml", "article.edit.en", "article.submit", "entity.edit", "media.manage", "quiz.manage", "report.manage"],
  TRANSLATOR: ["article.edit.en", "article.submit"], // translates between languages; cannot publish (FRD)
  SCHOLARLY_REVIEWER: ["article.review", "report.manage"], // reviews, comments, approves/rejects
  PUBLISHER: ["article.publish", "notification.send", "analytics.view"],
};
// NOTE: SUPER_ADMIN deliberately has no "article.review": approval must come from a scholarly reviewer (FR-90), never be bypassed.

export const can = (role: AdminRole | null | undefined, cap: Capability): boolean => !!role && M[role].includes(cap);
export const capabilities = (role: AdminRole): readonly Capability[] => M[role];
