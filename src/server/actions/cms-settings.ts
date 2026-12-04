"use server";
import { revalidatePath } from "next/cache";
import { withAdmin } from "@/server/cms/guard";
import { updateSetting } from "@/server/cms/settings";

export async function updateSettingAction(key: string, value: unknown) {
  return withAdmin("settings.manage", async (actor) => {
    const r = await updateSetting(actor, key, value);
    if (r.ok) {
      revalidatePath("/admin/settings");
      revalidatePath("/", "layout");
    }
    return r;
  });
}
