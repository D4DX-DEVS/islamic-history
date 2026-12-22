import Link from "next/link";
import { Moon } from "lucide-react";

export function Logo({ name, className }: { name: string; className?: string }) {
  return (
    <Link href="/" className={`flex items-center gap-3 ${className ?? ""}`}>
      <span className="grid size-[46px] place-items-center rounded-[14px] bg-brown text-amber-soft">
        <Moon size={26} strokeWidth={1.8} aria-hidden />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="font-head text-[21px] font-bold text-brown max-[359px]:text-[16px]">{name}</span>
        <span className="font-ui text-[11px] font-semibold uppercase tracking-[.16em] text-brown-500">Islamic History</span>
      </span>
    </Link>
  );
}
