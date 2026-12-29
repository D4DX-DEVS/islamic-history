import Link from "next/link";
import { Moon } from "lucide-react";

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-3 max-sm:gap-2.5 ${className ?? ""}`}>
      <span className="grid size-[46px] max-sm:size-9 max-sm:rounded-[11px] place-items-center rounded-[14px] bg-brown text-amber-soft">
        <Moon size={26} strokeWidth={1.8} aria-hidden className="max-sm:size-5" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="font-head text-[21px] font-bold text-brown max-sm:text-[17px] max-[359px]:text-[16px]">{name}</span>
        <span className="font-ui text-[11px] max-sm:text-[9.5px] font-semibold uppercase tracking-[.16em] text-brown-500">Islamic History</span>
      </span>
    </Link>
  );
}
