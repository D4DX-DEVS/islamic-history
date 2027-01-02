import { revalidateTag } from "next/cache";

export const CONTENT_TAG = "public-content";

/** Tables shown on public pages. Per-visitor and log tables are left out: writing to them must not drop the shared cache. */
const CONTENT_MODELS = new Set([
  "Media", "Era", "Topic", "Article", "ArticleTranslation", "ArticleReview", "ArticleReference", "ArticlePerson", "ArticleEvent", "ArticlePlace", "ArticleGlossary",
  "Person", "PersonRelation", "PersonTeacher", "Event", "EventPerson", "Place", "Dynasty", "DynastyRuler", "TimelineItem", "Reference", "ReferenceLink",
  "GlossaryTerm", "HistoricalMap", "MapMarker", "MapRoute", "Quiz", "Question", "Answer", "LearningPath", "LearningPathItem", "Banner", "AppSetting",
  "Book", "BookIntro", "BookChapter", "BookSubheading", "BookFootnote",
]);
const WRITES = new Set(["create", "createMany", "createManyAndReturn", "update", "updateMany", "updateManyAndReturn", "upsert", "delete", "deleteMany"]);

export const changesContent = (model: string, operation: string) => WRITES.has(operation) && CONTENT_MODELS.has(model);

// On globalThis because Next loads server actions and pages as separate copies of this module in one server.
const g = globalThis as unknown as { contentVersion?: number };
/** Goes up with every content write on this server, so the in-memory search index knows when to rebuild. */
export const contentVersion = () => g.contentVersion ?? 0;

/** Next applies the tag when the action or route finishes, so after a surrounding transaction has committed. */
export function dropSharedContent(): void {
  g.contentVersion = contentVersion() + 1;
  try {
    revalidateTag(CONTENT_TAG);
  } catch {
    // Outside a Next action or route (seed, scripts, tests) there is no cache to clear.
  }
}
