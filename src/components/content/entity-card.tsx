import Link from "next/link";
import { CardHover } from "@/components/ui/card";
import { DemoBadge } from "./demo-badge";
// Generic list card used for articles, people, events, places, eras.
export function EntityCard({ href, tag, title, meta, sub, demo }: { href: string; tag?: string; title: string; meta?: string; sub?: string; demo?: boolean }) {
  return (
    <Link href={href} className="block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <CardHover className="flex h-full flex-col gap-1 p-4">
        <span className="flex items-center gap-2 text-xs font-bold text-brown-500">{tag}{demo && <DemoBadge />}</span>
        <span className="font-head text-[21px] font-bold leading-snug">{title}</span>
        {meta && <span className="text-sm text-brown-600">{meta}</span>}
        {sub && <span className="text-[13px] text-brown-600">{sub}</span>}
      </CardHover>
    </Link>
  );
}
