import * as React from "react";

// Home-page hero: same brown/amber gradient band as PageHero, laid out in two columns on wide screens (text + search on
// the left, a purely decorative crescent-and-star emblem on the right). Other pages keep PageHero unchanged.
export function HomeHero({ eyebrow, title, subtitle, children }: { eyebrow?: string; title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-brown text-cream shadow-[0_18px_40px_rgba(58,34,20,.18)]">
      <div className="absolute inset-0 bg-gradient-to-b from-[#4A2E3A] to-[#E8A040]" aria-hidden />
      <div className="absolute inset-0 bg-gradient-to-b from-brown-900/10 to-brown-900/90" aria-hidden />
      <div className="relative grid items-center gap-8 px-6 py-10 sm:px-11 sm:py-14 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-12">
        <div className="flex min-w-0 flex-col gap-3">
          {eyebrow && (
            <span className="inline-flex items-center gap-3 text-sm font-semibold text-amber-soft">
              <span aria-hidden className="h-px w-8 shrink-0 bg-amber-soft/70" />
              {eyebrow}
            </span>
          )}
          <h1 className="font-head text-[32px] leading-[1.3] sm:text-[44px]">{title}</h1>
          {subtitle && <p className="max-w-[680px] text-[17px] leading-[1.8] text-cream-300">{subtitle}</p>}
          {children}
        </div>
        <HeroEmblem />
      </div>
    </section>
  );
}

/** Decorative only (hidden from assistive tech): concentric rings with an eight-point star and a crescent, in the brand amber. */
function HeroEmblem() {
  return (
    <div aria-hidden className="hidden justify-center lg:flex">
      <svg viewBox="0 0 240 240" className="size-[240px] text-amber-soft" fill="none" stroke="currentColor">
        <circle cx="120" cy="120" r="116" strokeOpacity=".18" strokeWidth="1.5" />
        <circle cx="120" cy="120" r="92" strokeOpacity=".28" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
        <g strokeOpacity=".55" strokeWidth="2" strokeLinejoin="round">
          <rect x="62" y="62" width="116" height="116" rx="6" />
          <rect x="62" y="62" width="116" height="116" rx="6" transform="rotate(45 120 120)" />
        </g>
        <circle cx="120" cy="120" r="44" fill="currentColor" fillOpacity=".08" strokeOpacity=".4" strokeWidth="1.5" />
        <path d="M134 98a26 26 0 1 0 0 44a21 21 0 1 1 0-44z" fill="currentColor" fillOpacity=".9" stroke="none" />
      </svg>
    </div>
  );
}
