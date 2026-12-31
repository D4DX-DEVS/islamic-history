"use client";
import Link from "next/link";
import { ShieldCheck, User } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type SignInChoiceLabels = {
  signIn: string;
  open: string;
  title: string;
  admin: string;
  adminHint: string;
  user: string;
  userHint: string;
};

/** Guest header button: opens a two-option menu, Admin (CMS login) first, then User (reader sign-in). */
export function SignInChoice({ labels }: { labels: SignInChoiceLabels }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={labels.open}
        className="relative inline-flex h-9 shrink-0 items-center gap-2 rounded-full border-2 border-amber-soft bg-brown px-2 text-sm after:absolute after:-inset-1.5 after:content-[''] font-bold text-amber-soft hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber data-[state=open]:bg-brown-900 sm:px-4"
      >
        <User size={18} strokeWidth={1.8} aria-hidden />
        <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">{labels.signIn}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-2rem)]">
        <p className="px-3 pb-1 pt-2 text-xs text-brown-600">{labels.title}</p>
        <DropdownMenuItem asChild className="min-h-14 gap-3">
          <Link href="/admin/login">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brown text-amber-soft"><ShieldCheck size={18} strokeWidth={1.8} aria-hidden /></span>
            <span className="min-w-0">
              <span className="block font-bold">{labels.admin}</span>
              <span className="block text-xs text-brown-600">{labels.adminHint}</span>
            </span>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-14 gap-3">
          <Link href="/sign-in">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-cream-200 text-brown"><User size={18} strokeWidth={1.8} aria-hidden /></span>
            <span className="min-w-0">
              <span className="block font-bold">{labels.user}</span>
              <span className="block text-xs text-brown-600">{labels.userHint}</span>
            </span>
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
