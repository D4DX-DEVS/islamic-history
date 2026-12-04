"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { deleteEntityAction } from "@/server/actions/cms-crud";

/** Delete with confirmation. If the row is still referenced the server refuses and says by what. */
export function DeleteButton({ entityKey, id, label, entityLabel, redirectTo, compact }: {
  entityKey: string; id: string; label: string; entityLabel: string; redirectTo?: string; compact?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  return (
    <>
      <Button type="button" variant={compact ? "ghost" : "danger"} size="sm" onClick={() => setOpen(true)} aria-label={`Delete ${label}`}>
        <Trash2 size={16} aria-hidden />{compact ? <span className="sr-only">Delete</span> : "Delete"}
      </Button>
      <ConfirmDialog
        open={open} onOpenChange={setOpen} title={`Delete this ${entityLabel.toLowerCase()}?`}
        description={`"${label}" will be permanently deleted. If other content still uses it, the deletion is refused and you will see what uses it.`}
        confirmLabel="Delete" cancelLabel="Cancel"
        onConfirm={async () => {
          const r = await deleteEntityAction(entityKey, id);
          if (r.ok) { toast.success("Deleted"); if (redirectTo) router.push(redirectTo); else router.refresh(); }
          else toast.error(r.error, { duration: 9000 });
        }}
      />
    </>
  );
}
