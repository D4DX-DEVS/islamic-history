"use server";
import { revalidatePath } from "next/cache";
import { withAdmin } from "@/server/cms/guard";
import { createNotification, deleteNotification, sendNow, updateNotification } from "@/server/cms/notifications";

const done = () => { revalidatePath("/admin/notifications"); };

export async function saveNotificationAction(id: string | null, input: unknown) {
  return withAdmin("notification.send", async (a) => {
    const r = id ? await updateNotification(a, id, input) : await createNotification(a, input);
    if (r.ok) done();
    return r;
  });
}
export async function sendNotificationNowAction(id: string) {
  return withAdmin("notification.send", async (a) => { const r = await sendNow(a, id); if (r.ok) done(); return r; });
}
export async function deleteNotificationAction(id: string) {
  return withAdmin("notification.send", async (a) => { const r = await deleteNotification(a, id); if (r.ok) done(); return r; });
}
