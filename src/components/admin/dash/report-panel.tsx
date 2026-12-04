"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { addReportNoteAction, assignReportAction, setReportStatusAction } from "@/server/actions/cms-reports";

type User = { id: string; label: string };
const LABEL: Record<string, string> = { NEW: "New", ASSIGNED: "Assigned", IN_PROGRESS: "In progress", FIXED: "Fixed", CLOSED: "Closed" };
const noteSchema = z.object({ note: z.string().trim().min(1, "Write a note.").max(2000, "Note is too long (max 2000).") });
type NoteForm = z.infer<typeof noteSchema>;

export function ReportPanel({ id, status, assigneeId, users, nextStatuses }: { id: string; status: string; assigneeId: string | null; users: User[]; nextStatuses: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [assignee, setAssignee] = React.useState(assigneeId ?? "");
  const [to, setTo] = React.useState(nextStatuses[0] ?? "");
  const form = useForm<NoteForm>({ resolver: zodResolver(noteSchema), defaultValues: { note: "" } });
  const [resolution, setResolution] = React.useState("");

  async function run<T extends { ok: boolean; error?: string }>(fn: () => Promise<T>, okMsg: string): Promise<boolean> {
    setBusy(true);
    try {
      const r = await fn();
      if (r.ok) { toast.success(okMsg); router.refresh(); return true; }
      toast.error(r.error ?? "Could not save.");
      return false;
    } catch {
      toast.error("Network problem. Please try again.");
      return false;
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="assign-h" className="space-y-2">
        <h3 id="assign-h" className="font-bold text-brown">Assignee</h3>
        <Field label="Assign to" htmlFor="assignee">
          <Select id="assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Unassigned</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
          </Select>
        </Field>
        <Button size="sm" disabled={busy || assignee === (assigneeId ?? "")} onClick={() => run(() => assignReportAction(id, assignee || null), "Assignee saved")}>Save assignee</Button>
      </section>

      <section aria-labelledby="status-h" className="space-y-2">
        <h3 id="status-h" className="font-bold text-brown">Status: {LABEL[status]}</h3>
        {nextStatuses.length === 0 ? <p className="text-sm text-brown-600">No further steps.</p> : (
          <>
            <Field label="Move to" htmlFor="next-status">
              <Select id="next-status" value={to} onChange={(e) => setTo(e.target.value)}>
                {nextStatuses.map((s) => <option key={s} value={s}>{LABEL[s]}{status === "CLOSED" || (status === "FIXED" && s === "IN_PROGRESS") ? " (reopen)" : ""}</option>)}
              </Select>
            </Field>
            <Field label="Resolution note (optional, internal)" htmlFor="resolution">
              <Textarea id="resolution" rows={3} maxLength={2000} value={resolution} onChange={(e) => setResolution(e.target.value)} />
            </Field>
            <Button size="sm" disabled={busy || !to} onClick={async () => { if (await run(() => setReportStatusAction(id, to, resolution.trim() || undefined), "Status updated")) setResolution(""); }}>Update status</Button>
          </>
        )}
      </section>

      <form aria-labelledby="note-h" className="space-y-2" onSubmit={form.handleSubmit(async (v) => { if (await run(() => addReportNoteAction(id, v.note), "Note added")) form.reset(); })}>
        <h3 id="note-h" className="font-bold text-brown">Internal note</h3>
        <Field label="Add a note" htmlFor="note" error={form.formState.errors.note?.message}>
          <Textarea id="note" rows={3} aria-invalid={!!form.formState.errors.note} {...form.register("note")} />
        </Field>
        <Button type="submit" size="sm" variant="outline" disabled={busy}>Add note</Button>
      </form>
    </div>
  );
}
