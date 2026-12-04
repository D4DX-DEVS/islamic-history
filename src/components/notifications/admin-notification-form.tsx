"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Send, Trash2 } from "lucide-react";
import { FieldsForm } from "@/components/admin/crud/fields-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { deleteNotificationAction, saveNotificationAction, sendNotificationNowAction } from "@/server/actions/cms-notifications";
import type { FieldDef, Opt } from "@/server/cms/crud/types";

const fields = (articles: Opt[]): FieldDef[] => [
  { name: "titleMl", label: "Title (Malayalam)", type: "text", required: true, maxLen: 200, lang: "ml", row: "t" },
  { name: "titleEn", label: "Title (English)", type: "text", maxLen: 200, row: "t", hint: "Falls back to the Malayalam title." },
  { name: "bodyMl", label: "Message (Malayalam)", type: "textarea", required: true, maxLen: 2000, lang: "ml", row: "b" },
  { name: "bodyEn", label: "Message (English)", type: "textarea", maxLen: 2000, row: "b", hint: "Falls back to the Malayalam message." },
  { name: "audience", label: "Audience", type: "enum", required: true, default: "all", options: [{ value: "all", label: "Everyone with push on" }, { value: "guests", label: "Guests only (not signed in)" }, { value: "signed_in", label: "Signed-in users only" }] },
  { name: "articleId", label: "Link to article (optional)", type: "select", options: articles, hint: "Opens this published article when tapped. Empty opens the home page." },
  { name: "scheduledAt", label: "Schedule for (UTC)", type: "datetime", hint: "Leave empty to keep as a draft and use Send now. A scheduled notification is sent by the cron job within about 15 minutes after this time." },
];

export function NotificationForm({ id, initial, articles, readOnly, canSend, vapidReady, label }: {
  id?: string; initial: Record<string, unknown>; articles: Opt[]; readOnly: boolean; canSend: boolean; vapidReady: boolean; label?: string;
}) {
  const router = useRouter();
  const [confirm, setConfirm] = React.useState<null | "send" | "delete">(null);
  const f = React.useMemo(() => fields(articles), [articles]);
  return (
    <>
      <FieldsForm
        fields={f} initial={initial} options={{}} readOnly={readOnly} idPrefix="n"
        submitLabel={id ? "Save changes" : "Create notification"}
        onSubmit={async (v) => saveNotificationAction(id ?? null, v)}
        onSaved={() => { if (id) router.refresh(); else router.push("/admin/notifications"); }}
        extraActions={id && !readOnly ? (
          <>
            {canSend && <Button type="button" variant="accent" size="sm" disabled={!vapidReady} title={vapidReady ? undefined : "VAPID keys are not configured"} onClick={() => setConfirm("send")}><Send size={16} aria-hidden />Send now</Button>}
            <Button type="button" variant="danger" size="sm" onClick={() => setConfirm("delete")}><Trash2 size={16} aria-hidden />Delete</Button>
          </>
        ) : undefined}
      />
      {id && (
        <>
          <ConfirmDialog
            open={confirm === "send"} onOpenChange={(o) => setConfirm(o ? "send" : null)} danger={false}
            title="Send this notification now?" description="It is delivered to every matching subscription immediately and cannot be sent again. Unsaved form changes are not included: save first."
            confirmLabel="Send now" cancelLabel="Cancel"
            onConfirm={async () => {
              const r = await sendNotificationNowAction(id);
              if (r.ok) { toast.success(`Delivered ${r.delivered}, failed ${r.failed} (of ${r.recipients})`); router.refresh(); } else toast.error(r.error, { duration: 9000 });
            }}
          />
          <ConfirmDialog
            open={confirm === "delete"} onOpenChange={(o) => setConfirm(o ? "delete" : null)}
            title="Delete this notification?" description={`"${label ?? "Notification"}" will be permanently deleted.`} confirmLabel="Delete" cancelLabel="Cancel"
            onConfirm={async () => {
              const r = await deleteNotificationAction(id);
              if (r.ok) { toast.success("Deleted"); router.push("/admin/notifications"); } else toast.error(r.error, { duration: 9000 });
            }}
          />
        </>
      )}
    </>
  );
}
