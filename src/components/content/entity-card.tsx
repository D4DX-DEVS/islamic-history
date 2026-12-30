import Link from "next/link";
import { CardHover } from "@/components/ui/card";
import { DemoBadge } from "./demo-badge";
// Generic list card used for articles, people, events, places, eras. A page can set --card-title to change the title size.
export function EntityCard({ href, tag, title, meta, sub, demo }: { href: string; tag?: string; title: string; meta?: string; sub?: string; demo?: boolean }) {
  return (
    <Link href={href} className="block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="flex h-full flex-col gap-1 p-4 max-sm:gap-0.5 max-sm:p-2">
        <span className="flex items-center gap-2 text-xs font-bold text-brown-500 max-sm:text-[11px]">{tag && <span className="max-sm:truncate">{tag}</span>}{demo && <DemoBadge />}</span>
        <span className="font-head text-[length:var(--card-title,21px)] font-bold leading-snug max-sm:line-clamp-3 max-sm:text-[12.5px]">{title}</span>
        {meta && <span className="text-sm text-brown-600 max-sm:truncate max-sm:text-[11px]">{meta}</span>}
        {sub && <span className="text-[13px] text-brown-600 max-sm:truncate max-sm:text-[11px]">{sub}</span>}
      </CardHover>
    </Link>
  );
}
