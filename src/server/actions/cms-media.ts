"use server";
import { revalidatePath } from "next/cache";
import { withAdmin } from "../cms/guard";
import { deleteMedia, findMediaUsages, updateMedia } from "../cms/media";

// Uploads go through POST /api/admin/media/upload (multipart); these cover edit / delete / usage lookup.
export async function updateMediaAction(id: string, input: unknown) {
  const r = await withAdmin("media.manage", (a) => updateMedia(a, String(id), input));
  if (r.ok) revalidatePath("/admin/media");
  return r;
}
export async function deleteMediaAction(id: string) {
  const r = await withAdmin("media.manage", (a) => deleteMedia(a, String(id)));
  if (r.ok) revalidatePath("/admin/media");
  return r;
}
export async function mediaUsagesAction(id: string) {
  return withAdmin("media.manage", async () => ({ ok: true as const, usages: await findMediaUsages(String(id)) }));
}
