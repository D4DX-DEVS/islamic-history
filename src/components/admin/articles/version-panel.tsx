"use client";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { restoreAction, versionDiffAction } from "@/server/actions/cms-articles";
import type { EditorData, VersionDiff } from "@/server/cms/articles";

export function VersionPanel({ articleId, versions, current, canRestore, restoreHint }: {
  articleId: string; versions: EditorData["versions"]; current: number; canRestore: boolean; restoreHint: string;
}) {
  const [pending, start] = useTransition();
  const [diff, setDiff] = useState<VersionDiff | null>(null);
  const [error, setError] = useState("");
  const [target, setTarget] = useState<number | null>(null);

  const show = (version: number) => start(async () => {
    setError("");
    const r = await versionDiffAction({ articleId, version });
    if (r.ok) setDiff(r.diff); else setError(r.error);
  });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-brown-600">Current version: v{current}. Every manual save creates a version; autosaves within a minute are merged into one.{!canRestore && ` ${restoreHint}`}</p>
      {error && <p role="alert" className="text-xs font-semibold text-[#9B2C1F]">{error}</p>}
      {diff && (
        <div className="rounded-xl border border-cream-300 bg-cream-100 p-3 text-sm" aria-live="polite">
          <b>v{diff.version}</b>{diff.previous && <> vs v{diff.previous}</>}: {diff.vsPrevious.added} added, {diff.vsPrevious.removed} removed, {diff.vsPrevious.changed} changed block(s){diff.titleChanged && ", title changed"}.
          <br />Compared with the current draft: {diff.vsCurrent.added} added, {diff.vsCurrent.removed} removed, {diff.vsCurrent.changed} changed (restoring this version would reverse these).
        </div>
      )}
      <ul className="flex flex-col gap-1.5">
        {versions.map((v) => (
          <li key={v.version} className="flex flex-wrap items-center gap-2 rounded-lg bg-cream-100 px-3 py-1.5 text-sm">
            <b>v{v.version}</b><span className="text-xs text-brown-600">{v.author} · {new Date(v.at).toLocaleString()}</span>
            <span className="ms-auto flex gap-1">
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => show(v.version)}>View changes</Button>
              <Button type="button" variant="ghost" size="sm" disabled={!canRestore || v.version === current} title={canRestore ? undefined : restoreHint} onClick={() => setTarget(v.version)}>Restore</Button>
            </span>
          </li>
        ))}
      </ul>
      <ConfirmDialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)} danger={false} title={`Restore v${target}?`}
        description="The text of both languages returns to that version and is saved as a new version. Metadata and links are not changed."
        confirmLabel="Restore" cancelLabel="Cancel"
        onConfirm={async () => {
          const r = await restoreAction({ articleId, version: target });
          if (!r.ok) { toast.error(r.error); return; }
          toast.success(`Restored as v${r.version}`);
          window.location.reload(); // re-initialise the editor state from the restored content
        }} />
    </div>
  );
}
