import * as React from "react";
import { cn } from "@/lib/utils";

// Dark hero band used by About / Era / Explore etc. (gradient placeholder until CMS cover images exist).
// `compact` (Explore): shorter band, larger uppercase eyebrow with a thin rule, smaller title, faint decorative rings.
export function PageHero({ eyebrow, title, subtitle, children, compact = false }: { eyebrow?: string; title: string; subtitle?: string; children?: React.ReactNode; compact?: boolean }) {
  return (
    <section className={cn("relative flex items-end overflow-hidden rounded-[28px] bg-brown text-cream", compact ? "min-h-[200px] shadow-[0_18px_40px_rgba(58,34,20,.18)]" : "min-h-[260px]")}>
      <div className="absolute inset-0 bg-gradient-to-b from-[#4A2E3A] to-[#E8A040]" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-b from-brown-900/10 to-brown-900/90" aria-hidden />
      {compact && (
        <svg aria-hidden viewBox="0 0 240 240" fill="none" stroke="currentColor" className="absolute -end-10 -top-12 hidden size-[300px] text-amber-soft sm:block">
          <circle cx="120" cy="120" r="116" strokeOpacity=".14" strokeWidth="1.5" />
          <circle cx="120" cy="120" r="88" strokeOpacity=".22" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
          <circle cx="120" cy="120" r="60" strokeOpacity=".14" strokeWidth="1.5" />
        </svg>
      )}
      <div className={cn("relative flex flex-col px-6 sm:px-11", compact ? "gap-3 py-8 sm:py-9" : "gap-2 py-8 sm:py-10")}>
        {eyebrow &&
          (compact ? (
            <span className="inline-flex items-center gap-3 text-base font-bold uppercase text-amber-soft [html[lang=en]_&]:tracking-[0.18em] sm:text-lg">
              <span aria-hidden className="h-px w-8 shrink-0 bg-amber-soft/70" />
              {eyebrow}
            </span>
          ) : (
            <span className="text-sm font-semibold text-amber-soft">{eyebrow}</span>
          ))}
        <h1 className={cn("font-head", compact ? "text-2xl leading-snug text-cream-100 sm:text-[30px]" : "text-3xl leading-[1.4] sm:text-[42px]")}>{title}</h1>
        {subtitle && <p className="max-w-[720px] text-[17px] leading-[1.8] text-cream-300">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

// `caps`: smaller all-caps heading (same style as the home page section headings). Letter-spacing is English-only:
// it splits Malayalam conjuncts apart.
export function SectionHeading({ title, action, caps = false }: { title: string; action?: React.ReactNode; caps?: boolean }) {
  return (
    <div className="mb-4 mt-11 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className={cn("font-head text-brown", caps ? "text-xl uppercase leading-tight sm:text-[22px] [html[lang=en]_&]:tracking-wide" : "text-[28px]")}>{title}</h2>
      {action}
    </div>
  );
}
