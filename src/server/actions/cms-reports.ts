"use server";
import { revalidatePath } from "next/cache";
import { withAdmin } from "@/server/cms/guard";
import { addReportNote, assignReport, setReportStatus } from "@/server/cms/reports";

const done = () => { revalidatePath("/admin/reports"); revalidatePath("/admin"); };

export async function assignReportAction(id: string, assigneeId: string | null) {
  return withAdmin("report.manage", async (a) => { const r = await assignReport(a, { id, assigneeId }); if (r.ok) done(); return r; });
}
export async function setReportStatusAction(id: string, to: string, note?: string) {
  return withAdmin("report.manage", async (a) => { const r = await setReportStatus(a, { id, to, note: note || undefined }); if (r.ok) done(); return r; });
}
export async function addReportNoteAction(id: string, note: string) {
  return withAdmin("report.manage", async (a) => { const r = await addReportNote(a, { id, note }); if (r.ok) done(); return r; });
}
