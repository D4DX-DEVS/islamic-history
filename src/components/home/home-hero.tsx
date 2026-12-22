import * as React from "react";
import { HeroScene } from "./art";

// Home-page hero: brown band with the text, search and shortcuts on the left and a desert mosque scene behind a curved
// edge on the right. Below lg the scene becomes a strip under the text. Other pages keep PageHero unchanged.
export function HomeHero({ eyebrow, title, subtitle, children }: { eyebrow?: string; title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#4A2415] via-[#6E3A18] to-[#B06A26] text-cream shadow-[0_18px_40px_rgba(58,34,20,.2)]">
      <div className="relative z-10 flex min-w-0 flex-col gap-2.5 px-5 pb-6 pt-8 sm:px-11 sm:pt-10 lg:w-[62%] lg:pb-10 xl:w-[60%]">
        {eyebrow && (
          <span className="inline-flex items-center gap-3 text-sm font-semibold text-amber-soft">
            <span aria-hidden className="h-px w-8 shrink-0 bg-amber-soft/80 sm:w-10" />
            {eyebrow}
            <span aria-hidden className="hidden h-px w-10 shrink-0 bg-amber-soft/80 sm:block" />
          </span>
        )}
        <h1 className="font-head text-[30px] font-semibold leading-[1.35] sm:text-[38px] lg:text-[28px] xl:text-[35px]">{title}</h1>
        {subtitle && <p className="max-w-[560px] text-[15px] lg:max-xl:max-w-[440px] leading-[1.8] text-cream-100 sm:text-base">{subtitle}</p>}
        {children}
      </div>
      {/* One scene, repositioned by breakpoint: a second hidden copy would break the shared gradient ids. */}
      <div aria-hidden className="h-44 overflow-hidden sm:h-80 lg:absolute lg:inset-y-0 lg:end-0 lg:h-auto lg:w-[47%] lg:rounded-s-[100%_130%] lg:shadow-[-10px_0_40px_rgba(255,213,138,.35)]">
        <HeroScene className="block h-full w-full" />
      </div>
    </section>
  );
}
