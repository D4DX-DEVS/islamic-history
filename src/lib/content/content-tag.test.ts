import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { changesContent, dropSharedContent } from "./content-tag";

// Tables that never appear in the shared cache. A new table must be added here or to CONTENT_MODELS, so that a new kind of
// content cannot silently stay out of date on the site.
const NOT_CONTENT = [
  "User", "Account", "Session", "VerificationToken", "OtpCode", "ArticleVersion", "QuizAttempt", "PathProgress", "Badge", "UserBadge", "Bookmark", "ReadingList",
  "ReadingListItem", "Highlight", "Note", "ReadingProgress", "ReadingHistory", "ArticleRating", "Feedback", "SearchLog", "Notification", "PushSubscription", "Donation", "AuditLog",
];

describe("shared content cache", () => {
  it("knows every table", () => {
    const unknown = Prisma.dmmf.datamodel.models.map((m) => m.name).filter((m) => !changesContent(m, "update") && !NOT_CONTENT.includes(m));
    expect(unknown).toEqual([]);
  });
  it("is dropped by content writes only", () => {
    expect(changesContent("Article", "updateMany")).toBe(true);
    expect(changesContent("Article", "findMany")).toBe(false);
    expect(changesContent("SearchLog", "create")).toBe(false);
    expect(changesContent("Bookmark", "delete")).toBe(false);
  });
  it("does nothing outside Next", () => expect(() => dropSharedContent()).not.toThrow());
});
