"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "../session";
import { rateLimit } from "../rate-limit";
import { clearHistory, removeHistory } from "../library/history";
import { highlightCreateSchema, highlightUpdateSchema, idSchema, listNameSchema, progressSchema, slugSchema } from "../library/schemas";
import { createHighlight, deleteHighlight, updateHighlight } from "../library/highlights";
import { addToList, createList, deleteList, listsForArticle, removeFromList, renameList } from "../library/lists";
import { recordView, saveProgress } from "../library/progress";
import { z } from "zod";

type Res<T = object> = ({ ok: true } & T) | { ok: false; code: string };
const NEED_LOGIN = { ok: false as const, code: "SIGN_IN_REQUIRED" };
const INVALID = { ok: false as const, code: "INVALID" };
const LIMITED = { ok: false as const, code: "RATE_LIMITED" };

async function guard(bucket: string, max: number) {
  const u = await getCurrentUser();
  if (!u) return { u: null, err: NEED_LOGIN };
  if (!rateLimit(`lib:${bucket}:${u.id}`, max, 60_000)) return { u: null, err: LIMITED };
  return { u, err: null };
}

// ── reading tracking ──
export async function recordArticleView(input: unknown): Promise<Res<{ recorded: boolean; percent: number }>> {
  const { u, err } = await guard("view", 60);
  if (!u) return err;
  const p = slugSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await recordView(u.id, p.data.slug, u.settings);
  return r.ok ? { ok: true, recorded: r.recorded, percent: r.percent } : r;
}
export async function saveReadingProgress(input: unknown): Promise<Res<{ percent: number; completed: boolean }>> {
  const { u, err } = await guard("progress", 40);
  if (!u) return err;
  const p = progressSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await saveProgress(u.id, p.data.slug, p.data.percent);
  return r.ok ? r : r;
}

// ── history ──
export async function removeHistoryItem(input: unknown): Promise<Res> {
  const { u, err } = await guard("hist", 60);
  if (!u) return err;
  const p = idSchema.safeParse(input);
  if (!p.success) return INVALID;
  const ok = await removeHistory(u.id, p.data.id);
  revalidatePath("/library");
  return ok ? { ok: true } : { ok: false, code: "NOT_FOUND" };
}
export async function clearMyHistory(): Promise<Res> {
  const { u, err } = await guard("hist", 60);
  if (!u) return err;
  await clearHistory(u.id);
  revalidatePath("/library");
  return { ok: true };
}

// ── reading lists ──
export async function createReadingList(input: unknown): Promise<Res<{ id: string }>> {
  const { u, err } = await guard("list", 60);
  if (!u) return err;
  const p = listNameSchema.safeParse((input as { name?: unknown } | null)?.name);
  if (!p.success) return INVALID;
  const r = await createList(u.id, p.data);
  revalidatePath("/library");
  return r;
}
export async function renameReadingList(input: unknown): Promise<Res> {
  const { u, err } = await guard("list", 60);
  if (!u) return err;
  const p = z.object({ id: idSchema.shape.id, name: listNameSchema }).safeParse(input);
  if (!p.success) return INVALID;
  const r = await renameList(u.id, p.data.id, p.data.name);
  revalidatePath("/library");
  return r;
}
export async function deleteReadingList(input: unknown): Promise<Res> {
  const { u, err } = await guard("list", 60);
  if (!u) return err;
  const p = idSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await deleteList(u.id, p.data.id);
  revalidatePath("/library");
  return r;
}
const itemSchema = z.object({ listId: idSchema.shape.id, slug: slugSchema.shape.slug });
export async function addArticleToList(input: unknown): Promise<Res> {
  const { u, err } = await guard("list", 60);
  if (!u) return err;
  const p = itemSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await addToList(u.id, p.data.listId, p.data.slug);
  revalidatePath("/library");
  return r;
}
export async function removeArticleFromList(input: unknown): Promise<Res> {
  const { u, err } = await guard("list", 60);
  if (!u) return err;
  const p = itemSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await removeFromList(u.id, p.data.listId, p.data.slug);
  revalidatePath("/library");
  return r;
}
export async function getListsForArticle(input: unknown): Promise<Res<{ lists: { id: string; name: string; has: boolean }[] }>> {
  const { u, err } = await guard("list-read", 120);
  if (!u) return err;
  const p = slugSchema.safeParse(input);
  if (!p.success) return INVALID;
  return { ok: true, lists: await listsForArticle(u.id, p.data.slug) };
}

// ── highlights & notes ──
export async function getMyArticleHighlights(input: unknown): Promise<Res<{ highlights: import("../library/highlights").HighlightView[] }>> {
  const { u, err } = await guard("hl-read", 120);
  if (!u) return err;
  const p = slugSchema.safeParse(input);
  if (!p.success) return INVALID;
  const { highlightsForArticle } = await import("../library/highlights");
  return { ok: true, highlights: await highlightsForArticle(u.id, p.data.slug) };
}
export async function addHighlight(input: unknown): Promise<Res<{ highlight: import("../library/highlights").HighlightView }>> {
  const { u, err } = await guard("hl", 60);
  if (!u) return err;
  const p = highlightCreateSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await createHighlight(u.id, p.data);
  if (r.ok) revalidatePath("/library");
  return r;
}
export async function editHighlight(input: unknown): Promise<Res> {
  const { u, err } = await guard("hl", 60);
  if (!u) return err;
  const p = highlightUpdateSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await updateHighlight(u.id, p.data);
  revalidatePath("/library");
  return r;
}
export async function removeHighlight(input: unknown): Promise<Res> {
  const { u, err } = await guard("hl", 60);
  if (!u) return err;
  const p = idSchema.safeParse(input);
  if (!p.success) return INVALID;
  const r = await deleteHighlight(u.id, p.data.id);
  revalidatePath("/library");
  return r;
}
