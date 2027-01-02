"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { cmsFail, withAdmin, type CmsResult } from "../cms/guard";
import {
  deleteChapter, deleteFootnote, deleteIntro, deleteSubheading, moveSubheading, saveChapter, saveFootnote, saveIntro, saveLinks, saveSubheading, saveSubheadingPictures,
  type FootnoteOwner,
} from "../cms/books";

// Thin wrappers: authentication + capability via withAdmin; the rules live in ../cms/books (tested directly).
const id = z.string().min(1).max(64);
const ok = (...v: (string | null)[]) => v.every((x) => x === null || id.safeParse(x).success);
const bad = () => cmsFail("VALIDATION", "Invalid request.");
const refresh = (bookId: string) => { revalidatePath(`/admin/books/${bookId}`, "layout"); revalidatePath("/books", "layout"); };
type R = Promise<CmsResult<{ id: string }>>;
const owner = (o: FootnoteOwner): FootnoteOwner | null => ((o?.kind === "chapter" || o?.kind === "intro") && ok(o.id) ? { kind: o.kind, id: o.id } : null);

export async function saveIntroAction(bookId: string, input: unknown): R {
  if (!ok(bookId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await saveIntro(a, bookId, input); if (r.ok) refresh(bookId); return r; });
}
export async function deleteIntroAction(bookId: string): R {
  if (!ok(bookId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await deleteIntro(a, bookId); if (r.ok) refresh(bookId); return r; });
}
export async function saveChapterAction(bookId: string, chapterId: string | null, input: unknown): R {
  if (!ok(bookId, chapterId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await saveChapter(a, bookId, chapterId, input); if (r.ok) refresh(bookId); return r; });
}
export async function deleteChapterAction(bookId: string, chapterId: string): R {
  if (!ok(bookId, chapterId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await deleteChapter(a, bookId, chapterId); if (r.ok) refresh(bookId); return r; });
}
export async function saveSubheadingAction(bookId: string, chapterId: string, subId: string | null, input: unknown): R {
  if (!ok(bookId, chapterId, subId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await saveSubheading(a, bookId, chapterId, subId, input); if (r.ok) { refresh(bookId); revalidatePath("/articles", "layout"); } return r; });
}
export async function saveSubheadingPicturesAction(bookId: string, chapterId: string, subId: string, imageIds: string[]): R {
  if (!ok(bookId, chapterId, subId) || !Array.isArray(imageIds) || imageIds.length > 50 || !ok(...imageIds)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await saveSubheadingPictures(a, bookId, chapterId, subId, imageIds); if (r.ok) refresh(bookId); return r; });
}
export async function moveSubheadingAction(bookId: string, chapterId: string, subId: string, dir: "up" | "down"): R {
  if (!ok(bookId, chapterId, subId) || (dir !== "up" && dir !== "down")) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await moveSubheading(a, bookId, chapterId, subId, dir); if (r.ok) refresh(bookId); return r; });
}
export async function deleteSubheadingAction(bookId: string, chapterId: string, subId: string): R {
  if (!ok(bookId, chapterId, subId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await deleteSubheading(a, bookId, chapterId, subId); if (r.ok) refresh(bookId); return r; });
}
export async function saveFootnoteAction(bookId: string, o: FootnoteOwner, noteId: string | null, input: unknown): R {
  const own = owner(o);
  if (!own || !ok(bookId, noteId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await saveFootnote(a, bookId, own, noteId, input); if (r.ok) refresh(bookId); return r; });
}
export async function deleteFootnoteAction(bookId: string, o: FootnoteOwner, noteId: string): R {
  const own = owner(o);
  if (!own || !ok(bookId, noteId)) return bad();
  return withAdmin("entity.edit", async (a) => { const r = await deleteFootnote(a, bookId, own, noteId); if (r.ok) refresh(bookId); return r; });
}
export async function saveLinksAction(bookId: string, chapterId: string | null, input: unknown): R {
  if (!ok(bookId, chapterId)) return bad();
  return withAdmin("entity.edit", async (a) => {
    const r = await saveLinks(a, { bookId, chapterId }, input);
    if (r.ok) { refresh(bookId); for (const p of ["/eras", "/articles", "/places", "/events", "/maps", "/people", "/dynasties"]) revalidatePath(p, "layout"); }
    return r;
  });
}
