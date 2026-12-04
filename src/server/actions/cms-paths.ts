"use server";
import { revalidatePath } from "next/cache";
import { withAdmin } from "../cms/guard";
import { deletePath, savePath } from "../cms/paths";

export async function savePathAction(input: unknown) {
  const r = await withAdmin("quiz.manage", (a) => savePath(a, input));
  if (r.ok) { revalidatePath("/admin/paths"); revalidatePath("/paths"); }
  return r;
}
export async function deletePathAction(id: string) {
  const r = await withAdmin("quiz.manage", (a) => deletePath(a, String(id)));
  if (r.ok) { revalidatePath("/admin/paths"); revalidatePath("/paths"); }
  return r;
}
