import * as React from "react";

// Dark hero band used by About / Era / Explore etc. (gradient placeholder until CMS cover images exist).
export function PageHero({ eyebrow, title, subtitle, children }: { eyebrow?: string; title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <section className="relative flex min-h-[260px] items-end overflow-hidden rounded-[28px] bg-brown text-cream">
      <div className="absolute inset-0 bg-gradient-to-b from-[#4A2E3A] to-[#E8A040]" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-b from-brown-900/10 to-brown-900/90" aria-hidden />
      <div className="relative flex flex-col gap-2 px-6 py-8 sm:px-11 sm:py-10">
        {eyebrow && <span className="text-sm font-semibold text-amber-soft">{eyebrow}</span>}
        <h1 className="font-head text-3xl leading-[1.4] sm:text-[42px]">{title}</h1>
        {subtitle && <p className="max-w-[720px] text-[17px] leading-[1.8] text-cream-300">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <div className="mb-4 mt-11 flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="font-head text-[28px] text-brown">{title}</h2>
      {action}
    </div>
  );
}
