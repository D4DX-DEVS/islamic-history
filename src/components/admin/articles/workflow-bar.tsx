"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AdminRole, ArticleStatus } from "@prisma/client";
import { Smartphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { allowedNext } from "@/lib/workflow";
import { can } from "@/lib/rbac";
import { ACTION_LABEL, ERROR_HINT } from "@/i18n/strings-admin-articles";
import { deleteArticleAction, scheduleAction, transitionAction } from "@/server/actions/cms-articles";
import { StatusBadge } from "./status-badge";

const BLOCKED_PUBLISH = "Content must be approved by a reviewer first.";

export function WorkflowBar({ articleId, status, role, scheduledAt, publishedAt, flush, previewUrl }: {
  articleId: string; status: ArticleStatus; role: AdminRole; scheduledAt: string | null; publishedAt: string | null; flush: () => Promise<boolean>; previewUrl: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [changes, setChanges] = useState<{ open: boolean; text: string }>({ open: false, text: "" });
  const [showDelete, setShowDelete] = useState(false);
  const [showPhone, setShowPhone] = useState(false);
  const [when, setWhen] = useState("");

  const next = allowedNext(status, role);
  const canPublish = can(role, "article.publish");

  const run = (to: ArticleStatus, comment?: string) => start(async () => {
    setError("");
    if (!(await flush())) { setError("Your latest edits could not be saved, so the status was not changed."); return; }
    const r = await transitionAction({ articleId, to, comment });
    if (!r.ok) { const m = ERROR_HINT[r.code] ?? r.error; setError(r.code === "MISSING_SOURCES" ? `MISSING_SOURCES — ${r.error} ${ERROR_HINT.MISSING_SOURCES}` : m); toast.error(m); return; }
    toast.success(`Status: ${to.replace("_", " ").toLowerCase()}`);
    setChanges({ open: false, text: "" });
    router.refresh();
  });

  const doSchedule = () => start(async () => {
    setError("");
    const d = new Date(when);
    if (!when || Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) { setError("Choose a date and time in the future."); return; }
    const r = await scheduleAction({ articleId, at: d.toISOString() });
    if (!r.ok) { setError(r.error); toast.error(r.error); return; }
    toast.success("Publication scheduled");
    router.refresh();
  });

  return (
    <section aria-label="Editorial workflow" className="mb-4 rounded-card border border-cream-300 bg-cream-50 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold">Status</span><StatusBadge status={status} />
        {scheduledAt && <span className="text-xs text-brown-600">Scheduled for {new Date(scheduledAt).toLocaleString()}</span>}
        {publishedAt && status === "PUBLISHED" && <span className="text-xs text-brown-600">Published {new Date(publishedAt).toLocaleDateString()}</span>}
        <span className="ms-auto flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowPhone(true)}><Smartphone size={15} aria-hidden />Preview on phone</Button>
          {role === "SUPER_ADMIN" && status === "DRAFT" && <Button type="button" variant="danger" size="sm" onClick={() => setShowDelete(true)}><Trash2 size={15} aria-hidden />Delete draft</Button>}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {next.length === 0 && !canPublish && <p className="text-sm text-brown-600">Your role has no workflow actions for this status.</p>}
        {next.map((to) => to === "CHANGES_REQUESTED" ? (
          <Button key={to} type="button" variant="outline" size="sm" disabled={pending} onClick={() => setChanges({ open: true, text: "" })}>{ACTION_LABEL[to]}</Button>
        ) : (
          <Button key={to} type="button" variant={to === "PUBLISHED" || to === "APPROVED" ? "accent" : "primary"} size="sm" disabled={pending} onClick={() => run(to)}>{ACTION_LABEL[to]}</Button>
        ))}
        {canPublish && status !== "APPROVED" && status !== "PUBLISHED" && status !== "ARCHIVED" && (
          <Button type="button" variant="accent" size="sm" disabled title={BLOCKED_PUBLISH}>Publish now</Button>
        )}
      </div>
      {canPublish && status !== "APPROVED" && status !== "PUBLISHED" && status !== "ARCHIVED" && <p className="mt-2 text-xs text-brown-600">{BLOCKED_PUBLISH}</p>}

      {canPublish && status === "APPROVED" && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">Schedule publication
            <Input type="datetime-local" value={when} min={new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)} onChange={(e) => setWhen(e.target.value)} className="min-h-11" />
          </label>
          <Button type="button" variant="outline" size="sm" disabled={pending || !when} onClick={doSchedule}>Schedule</Button>
        </div>
      )}
      {error && <p role="alert" className="mt-3 rounded-xl border border-[#E4B0A6] bg-[#FBEAE6] px-3 py-2 text-sm font-semibold text-[#7A1F13]">{error}</p>}

      <Dialog open={changes.open} onOpenChange={(o) => setChanges((c) => ({ ...c, open: o }))}>
        <DialogContent>
          <DialogTitle>Request changes</DialogTitle>
          <DialogDescription className="mt-2 text-sm text-brown-600">A comment is required. The editor sees it in the review panel.</DialogDescription>
          <Textarea aria-label="What needs to change" rows={4} className="mt-3" value={changes.text} maxLength={2000} onChange={(e) => setChanges((c) => ({ ...c, text: e.target.value }))} />
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setChanges({ open: false, text: "" })}>Cancel</Button>
            <Button type="button" size="sm" disabled={pending || !changes.text.trim()} onClick={() => run("CHANGES_REQUESTED", changes.text)}>Send</Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={showDelete} onOpenChange={setShowDelete} title="Delete this draft?" description="The draft, its translations, versions and comments are permanently deleted. This cannot be undone."
        confirmLabel="Delete permanently" cancelLabel="Cancel"
        onConfirm={async () => { const r = await deleteArticleAction({ articleId }); if (!r.ok) { setError(r.error); toast.error(r.error); return; } toast.success("Draft deleted"); router.push("/admin/articles"); }} />

      <Dialog open={showPhone} onOpenChange={setShowPhone}>
        <DialogContent className="max-w-[460px]">
          <DialogTitle>Preview on phone</DialogTitle>
          <DialogDescription className="mt-1 text-xs text-brown-600">Shows the last saved draft (save first). Only signed-in CMS users can open this page.</DialogDescription>
          <div className="mx-auto mt-3 w-[390px] max-w-full overflow-hidden rounded-[28px] border-4 border-brown-900 bg-white">
            {showPhone && <iframe title="Phone preview" src={previewUrl} className="h-[640px] w-full" />}
          </div>
          <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-brown-500 underline">Open in a new tab</a>
        </DialogContent>
      </Dialog>
    </section>
  );
}
