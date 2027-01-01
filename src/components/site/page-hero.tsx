import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { ExploreScene } from "@/components/browse/explore-art";
import { cn } from "@/lib/utils";

// Banner used by every page except home: same colours as the home hero, only as tall as its text, faint rings on the end.
// `compact` (Explore): large gold eyebrow, smaller title, and a picture at the end instead of the rings.
// `ruled` (Books, Events, Glossary): the title itself looks like that eyebrow, with a smaller subtitle below it.
const ruledText = "inline-flex items-center gap-3 text-base font-bold uppercase text-amber-soft [html[lang=en]_&]:tracking-[0.18em] sm:text-[22px] sm:leading-8";
const ruledSub = "text-sm leading-[1.6] sm:text-lg"; // the line below it, same size on both banners
const rule = <span aria-hidden className="h-px w-8 shrink-0 bg-amber-soft/70" />;

export function PageHero({ eyebrow, title, subtitle, children, compact = false, ruled = false }: { eyebrow?: string; title: string; subtitle?: string; children?: React.ReactNode; compact?: boolean; ruled?: boolean }) {
  return (
    <section className={cn("relative flex min-h-[116px] max-sm:min-h-0 items-center overflow-hidden rounded-[24px] bg-banner text-cream shadow-[0_12px_30px_rgba(58,34,20,.18)] sm:min-h-[132px]", compact && "[background-image:linear-gradient(to_right,#4a1018,#6e2f1a_60%,#8a4a1e)]")}>
      {compact ? <ExploreScene className="absolute inset-y-0 start-[56%] aspect-[4/1] h-full max-w-none max-md:opacity-30" /> : <svg aria-hidden data-deco viewBox="0 0 240 240" fill="none" stroke="currentColor" className="absolute -end-10 top-1/2 hidden size-[280px] -translate-y-1/2 text-amber-soft sm:block">
        <circle cx="120" cy="120" r="116" strokeOpacity=".2" strokeWidth="1.5" />
        <circle cx="120" cy="120" r="88" strokeOpacity=".32" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
        <circle cx="120" cy="120" r="60" strokeOpacity=".2" strokeWidth="1.5" />
      </svg>}
      <div className={cn("relative flex flex-col px-5 sm:px-11", compact || ruled ? "gap-1 py-3 sm:gap-2 sm:py-6" : "gap-0.5 py-3 sm:gap-1 sm:py-6")}>
        {eyebrow &&
          (compact ? (
            <span className="bg-gradient-to-b from-[#ffe3a0] to-[#e9a63c] bg-clip-text font-head text-[24px] font-bold leading-[1.35] text-transparent sm:text-[38px]">{eyebrow}</span>
          ) : (
            <span className="text-sm max-sm:text-[12px] font-semibold text-amber-soft">{eyebrow}</span>
          ))}
        <h1 className={ruled ? cn(ruledText, "leading-[inherit]") : cn("font-head", compact ? "text-[13px] leading-[1.6] text-cream-100 sm:text-base" : "text-[clamp(18px,5vw,22px)] font-semibold leading-[1.4] sm:text-[34px]")}>{ruled && rule}{title}</h1>
        {subtitle && <p className={cn("max-w-[720px] leading-[1.6] text-cream-100", ruled ? cn("font-head", ruledSub) : "text-[clamp(12.5px,3.3vw,14px)] sm:text-base")}>{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

// `caps`: smaller all-caps heading (same style as the home page section headings). Letter-spacing is English-only:
// it splits Malayalam conjuncts apart.
// `icon` (Explore): bold heading with a line icon before it and a gold underline.
export function SectionHeading({ title, action, caps = false, icon: Icon }: { title: string; action?: React.ReactNode; caps?: boolean; icon?: LucideIcon }) {
  if (Icon)
    return (
      <div className="mb-3 mt-6 flex items-center gap-3 sm:mb-4 sm:mt-9 sm:gap-4">
        <Icon aria-hidden data-deco strokeWidth={1.7} className="size-7 shrink-0 text-[color:var(--icon-amber)] sm:size-10" />
        <h2 className="relative pb-1 pe-5 font-head text-[19px] font-bold leading-snug text-[color:var(--heading)] after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-full after:bg-gradient-to-r after:from-amber after:to-amber/40 sm:text-[28px]">{title}</h2>
      </div>
    );
  return (
    <div className="mb-2 mt-5 flex sm:mb-4 sm:mt-11 flex-wrap items-baseline justify-between gap-2">
      <h2 className={cn("font-head text-[color:var(--heading)]", caps ? "text-[clamp(15.5px,4.4vw,19px)] uppercase leading-tight sm:text-[22px] [html[lang=en]_&]:tracking-wide" : "text-[clamp(16.5px,4.7vw,20px)] leading-snug sm:text-[28px] sm:leading-[inherit]")}>{title}</h2>
      {action}
    </div>
  );
}
