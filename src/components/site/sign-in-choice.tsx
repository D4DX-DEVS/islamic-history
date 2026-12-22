"use client";
import Link from "next/link";
import { ChevronDown, ShieldCheck, User } from "lucide-react";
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
        className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-brown px-3 text-sm font-bold text-amber-soft hover:bg-brown-900 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber data-[state=open]:bg-brown-900 sm:px-4"
      >
        <User size={20} strokeWidth={1.8} aria-hidden />
        <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">{labels.signIn}</span>
        <ChevronDown size={16} strokeWidth={2} aria-hidden className="hidden transition-transform group-data-[state=open]:rotate-180 sm:block" />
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
