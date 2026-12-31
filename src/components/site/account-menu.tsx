"use client";
import Link from "next/link";
import { Loader2, User } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useSignOut } from "@/components/ui/auth-notice";

export type AccountMenuLabels = {
  open: string;
  library: string;
  settings: string;
  admin: string;
  signOut: string;
  signedInAs: string;
};

/** Signed-in dropdown. Items are real links / a real sign-out action; nothing here is decorative. */
export function AccountMenu({ name, email, isCms, labels }: { name: string; email: string | null; isCms: boolean; labels: AccountMenuLabels }) {
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  const { pending, signOut } = useSignOut("/");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={labels.open}
        className="relative grid size-10 shrink-0 place-items-center rounded-full border-2 border-amber-soft bg-brown text-base after:absolute after:-inset-1 after:content-[''] font-bold text-amber-soft hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber"
      >
        {initial === "?" ? <User size={20} strokeWidth={1.8} aria-hidden /> : <span aria-hidden>{initial}</span>}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-2rem)]">
        <div className="px-3 py-2">
          <p className="text-xs text-brown-600">{labels.signedInAs}</p>
          <p className="truncate text-sm font-bold">{name}</p>
          {email && <p className="truncate text-xs text-brown-600">{email}</p>}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/library">{labels.library}</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/settings">{labels.settings}</Link></DropdownMenuItem>
        {isCms && <DropdownMenuItem asChild><Link href="/admin">{labels.admin}</Link></DropdownMenuItem>}
        <DropdownMenuSeparator />
        {/* Signs out from the item's own select event. (A submit button inside a form here could lose the click: the
            menu closes and removes the form before the browser submits it.) The menu stays open with a spinner and the
            item disabled until the request finishes, so a second click cannot start a second sign-out. */}
        <DropdownMenuItem
          disabled={pending}
          aria-busy={pending}
          onSelect={(e) => { e.preventDefault(); void signOut(); }}
          className="data-[disabled]:cursor-wait data-[disabled]:opacity-70"
        >
          {labels.signOut}
          {pending && <Loader2 size={16} aria-hidden className="ms-auto animate-spin" />}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
