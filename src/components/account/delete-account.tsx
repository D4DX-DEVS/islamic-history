"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { clearPrivateCaches } from "@/lib/offline/clear-private-caches";
import { deleteMyAccount } from "@/server/actions/account";
import type { AcctStrings } from "@/i18n/strings-account";
import { errText } from "./auth-utils";
import { FormError } from "./form-error";
import { Section } from "./section";

/** Accounts with a password confirm with it; others type the phrase DELETE. CMS accounts cannot self-delete. */
export function DeleteAccount({ a, hasPassword, isAdmin }: { a: AcctStrings; hasPassword: boolean; isAdmin: boolean }) {
  const s = a.settings;
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState("");
  const [err, setErr] = React.useState<string>();
  const ready = hasPassword ? value.length > 0 : value === "DELETE";

  return (
    <Section title={s.danger}>
      <p className="text-sm text-brown-600">{s.dangerBody}</p>
      {isAdmin ? (
        <p role="note" className="text-sm font-semibold">{s.adminNoDelete}</p>
      ) : (
        <>
          <Field label={hasPassword ? s.deletePassword : s.deletePhrase} htmlFor="del-confirm">
            <Input
              id="del-confirm"
              type={hasPassword ? "password" : "text"}
              autoComplete={hasPassword ? "current-password" : "off"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="max-w-sm"
            />
          </Field>
          <FormError>{err}</FormError>
          <div>
            <Button type="button" variant="danger" size="sm" disabled={!ready} onClick={() => { setErr(undefined); setOpen(true); }}>{s.deleteBtn}</Button>
          </div>
          <ConfirmDialog
            open={open}
            onOpenChange={setOpen}
            title={s.deleteTitle}
            description={s.deleteBody}
            confirmLabel={s.deleteConfirm}
            cancelLabel={a.cancel}
            onConfirm={async () => {
              // On success the server signs out and redirects to "/".
              const r = await deleteMyAccount(hasPassword ? { password: value } : { confirmPhrase: value });
              if (r.ok) { void clearPrivateCaches(); router.push("/"); }
              else setErr(errText(a, r.code));
            }}
          />
        </>
      )}
    </Section>
  );
}
