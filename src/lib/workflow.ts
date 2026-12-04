// FR-89/FR-90: Draft → In Translation → In Review → Changes Requested / Approved → Published (→ Archived).
// Pure functions so they are unit-testable and enforced server-side in every API route.
import type { AdminRole, ArticleStatus } from "@prisma/client";

export const TRANSITIONS: Record<ArticleStatus, { to: ArticleStatus; roles: AdminRole[] }[]> = {
  DRAFT: [
    { to: "IN_TRANSLATION", roles: ["CONTENT_EDITOR", "SUPER_ADMIN"] },
    { to: "IN_REVIEW", roles: ["CONTENT_EDITOR", "SUPER_ADMIN"] },
    { to: "ARCHIVED", roles: ["CONTENT_EDITOR", "SUPER_ADMIN"] },
  ],
  IN_TRANSLATION: [
    { to: "IN_REVIEW", roles: ["TRANSLATOR", "CONTENT_EDITOR", "SUPER_ADMIN"] },
    { to: "DRAFT", roles: ["TRANSLATOR", "CONTENT_EDITOR", "SUPER_ADMIN"] },
  ],
  IN_REVIEW: [
    { to: "APPROVED", roles: ["SCHOLARLY_REVIEWER"] }, // only a reviewer may approve (FR-90)
    { to: "CHANGES_REQUESTED", roles: ["SCHOLARLY_REVIEWER"] },
  ],
  CHANGES_REQUESTED: [
    { to: "IN_REVIEW", roles: ["CONTENT_EDITOR", "TRANSLATOR", "SUPER_ADMIN"] },
    { to: "DRAFT", roles: ["CONTENT_EDITOR", "SUPER_ADMIN"] },
  ],
  APPROVED: [
    { to: "PUBLISHED", roles: ["PUBLISHER", "SUPER_ADMIN"] },
    { to: "DRAFT", roles: ["CONTENT_EDITOR", "SUPER_ADMIN"] }, // editing approved content re-opens the cycle
  ],
  PUBLISHED: [
    { to: "ARCHIVED", roles: ["PUBLISHER", "SUPER_ADMIN"] },
    { to: "DRAFT", roles: ["CONTENT_EDITOR", "SUPER_ADMIN"] },
  ],
  ARCHIVED: [{ to: "DRAFT", roles: ["CONTENT_EDITOR", "SUPER_ADMIN"] }],
};

export type TransitionResult = { ok: true } | { ok: false; error: string; code: "FORBIDDEN_ROLE" | "INVALID_TRANSITION" | "NOT_APPROVED" };

export function canTransition(from: ArticleStatus, to: ArticleStatus, role: AdminRole | null | undefined): TransitionResult {
  if (to === "PUBLISHED" && from !== "APPROVED")
    return { ok: false, code: "NOT_APPROVED", error: "Content must be approved by a reviewer first." }; // FR-90 message
  const rule = TRANSITIONS[from]?.find((t) => t.to === to);
  if (!rule) return { ok: false, code: "INVALID_TRANSITION", error: `Cannot move from ${from} to ${to}.` };
  if (!role || !rule.roles.includes(role)) return { ok: false, code: "FORBIDDEN_ROLE", error: "Your role cannot perform this action." };
  return { ok: true };
}

export function allowedNext(from: ArticleStatus, role: AdminRole | null | undefined): ArticleStatus[] {
  return TRANSITIONS[from].filter((t) => role && t.roles.includes(role)).map((t) => t.to);
}
