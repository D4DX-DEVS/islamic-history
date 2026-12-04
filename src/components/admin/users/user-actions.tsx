"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { resetUserTwoFactorAction, setUserActiveAction, setUserRoleAction } from "@/server/actions/cms-users";
import { CMS_ROLES, ROLE_LABEL, type CmsRole } from "./schema";

type U = { id: string; role: CmsRole | null; deleted: boolean; hasPassword: boolean; twoFactorEnabled: boolean };

export function UserActions({ user, isSelf }: { user: U; isSelf: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [role, setRole] = useState<string>(user.role ?? "NONE");
  const [confirmRole, setConfirmRole] = useState(false);
  const [confirmActive, setConfirmActive] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [pw, setPw] = useState("");
  const [pwError, setPwError] = useState<string>();
  const selfWhy = "You cannot do this to your own account.";

  const done = (msg: string) => { toast.success(msg); router.refresh(); };
  const submitRole = async () => {
    const r = await setUserRoleAction(user.id, role === "NONE" ? null : (role as CmsRole));
    if (!r.ok) { toast.error(r.error); return; }
    done(r.needsPassword ? "Role updated. This account has no password, so it cannot sign in to the CMS until one is set." : "Role updated");
  };

  return (
    <div className="grid gap-5">
      <Card className="p-4">
        <h2 className="mb-3 font-head text-lg font-bold text-brown">CMS role</h2>
        {user.deleted && <p className="mb-2 text-sm text-brown-600">Reactivate this user before changing their role.</p>}
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Role" htmlFor="u-role" className="min-w-[14rem]">
            <Select id="u-role" value={role} onChange={(e) => setRole(e.target.value)} disabled={isSelf || user.deleted}>
              <option value="NONE">No CMS role (reader)</option>
              {CMS_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </Select>
          </Field>
          <Button type="button" disabled={pending || isSelf || user.deleted || role === (user.role ?? "NONE")} onClick={() => setConfirmRole(true)}>Change role</Button>
        </div>
        {isSelf && <p className="mt-2 text-xs text-brown-600">{selfWhy}</p>}
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 font-head text-lg font-bold text-brown">Two-factor authentication</h2>
        <p className="mb-3 text-sm text-brown-600">Resetting clears the secret, recovery codes and replay state; the user must enrol again at next sign-in. You must confirm with your own password.</p>
        <Button type="button" variant="outline" size="sm" disabled={isSelf || !user.role} onClick={() => { setPw(""); setPwError(undefined); setResetOpen(true); }}>Reset 2FA</Button>
        {!user.role && <p className="mt-2 text-xs text-brown-600">Only available for users with a CMS role.</p>}
        {isSelf && <p className="mt-2 text-xs text-brown-600">{selfWhy}</p>}
      </Card>

      <Card className="p-4">
        <h2 className="mb-2 font-head text-lg font-bold text-brown">Account status</h2>
        <p className="mb-3 text-sm text-brown-600">{user.deleted ? "This account is deactivated and cannot sign in." : "Deactivating blocks all sign-ins immediately. Content they authored is kept."}</p>
        <Button type="button" variant={user.deleted ? "primary" : "danger"} size="sm" disabled={isSelf || pending} onClick={() => { if (!user.deleted) { setConfirmActive(true); return; } start(async () => { const r = await setUserActiveAction(user.id, true); if (r.ok) done("User reactivated"); else toast.error(r.error); }); }}>
          {user.deleted ? "Reactivate" : "Deactivate"}
        </Button>
        {isSelf && <p className="mt-2 text-xs text-brown-600">{selfWhy}</p>}
      </Card>

      <ConfirmDialog open={confirmRole} onOpenChange={setConfirmRole} danger={false} title="Change role?" confirmLabel="Change role" cancelLabel="Cancel"
        description={role === "NONE" ? "Removing the CMS role also clears this user's 2FA enrolment." : `Set the role to ${ROLE_LABEL[role as CmsRole]}. The change applies immediately and is recorded in the audit log.`} onConfirm={submitRole} />
      <ConfirmDialog open={confirmActive} onOpenChange={setConfirmActive} title="Deactivate this user?" confirmLabel="Deactivate" cancelLabel="Cancel"
        description="They are signed out of the CMS and cannot sign in until reactivated."
        onConfirm={async () => { const r = await setUserActiveAction(user.id, false); if (r.ok) done("User deactivated"); else toast.error(r.error); }} />

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogTitle>Reset two-factor authentication</DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-7 text-brown-600">Type <b>your own</b> password to confirm.</DialogDescription>
          <form className="mt-4 grid gap-4" onSubmit={(e) => { e.preventDefault(); start(async () => {
            const r = await resetUserTwoFactorAction(user.id, pw);
            if (!r.ok) { setPwError(r.error); return; }
            setResetOpen(false); setPw(""); done("2FA reset. The user must enrol again at next sign-in.");
          }); }}>
            <Field label="Your password" htmlFor="u-pw" error={pwError}>
              <Input id="u-pw" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!pwError} />
            </Field>
            <div className="flex justify-end gap-3">
              <DialogClose asChild><Button type="button" variant="ghost" size="sm">Cancel</Button></DialogClose>
              <Button type="submit" variant="danger" size="sm" disabled={pending || !pw}>{pending ? "Resetting..." : "Reset 2FA"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
