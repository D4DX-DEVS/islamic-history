"use server";
import { revalidatePath } from "next/cache";
import { withAdmin, type CmsResult } from "@/server/cms/guard";
import * as A from "@/server/cms/articles";

// Thin wrappers: authentication + role gate via withAdmin; all validation/business rules live in src/server/cms/articles.ts.
const rv = (id?: string) => { revalidatePath("/admin/articles"); if (id) revalidatePath(`/admin/articles/${id}`); };
const arg = (v: unknown) => (v && typeof v === "object" ? (v as { articleId?: string }).articleId : undefined);

export async function createArticleAction(input: unknown): Promise<CmsResult<{ id: string }>> {
  return withAdmin("article.edit.ml", async (a) => { const r = await A.createArticle(a, input); if (r.ok) rv(); return r; });
}
export async function saveArticleAction(input: unknown): Promise<CmsResult<{ version: number; coalesced: boolean; savedAt: string }>> {
  return withAdmin(null, async (a) => A.saveArticle(a, input)); // role matrix (ml/en) enforced inside saveArticle
}
export async function setTranslationStatusAction(input: unknown) {
  return withAdmin("article.edit.en", async (a) => { const r = await A.setTranslationStatus(a, input); if (r.ok) rv(arg(input)); return r; });
}
export async function transitionAction(input: unknown) {
  return withAdmin(null, async (a) => { const r = await A.transition(a, input); if (r.ok) rv(arg(input)); return r; });
}
export async function scheduleAction(input: unknown) {
  return withAdmin("article.publish", async (a) => { const r = await A.schedule(a, input); if (r.ok) rv(arg(input)); return r; });
}
export async function restoreAction(input: unknown) {
  return withAdmin("article.edit.ml", async (a) => { const r = await A.restore(a, input); if (r.ok) rv(arg(input)); return r; });
}
export async function addCommentAction(input: unknown) {
  return withAdmin(null, async (a) => A.addComment(a, input));
}
export async function resolveCommentAction(input: unknown) {
  return withAdmin(null, async (a) => A.resolveComment(a, input));
}
export async function versionDiffAction(input: unknown) {
  return withAdmin(null, async (a) => A.versionDiff(a, input));
}
export async function deleteArticleAction(input: unknown) {
  return withAdmin("article.delete", async (a) => { const r = await A.deleteArticle(a, input); if (r.ok) rv(); return r; });
}
export async function lookupAction(input: unknown) {
  return withAdmin(null, async (a) => A.lookup(a, input));
}
