import * as React from "react";
import { HeroScene } from "./art";

// Home-page hero: brown band with the text, search and shortcuts on the left and a desert mosque scene behind a curved
// edge on the right. Below lg the scene is a small picture in the top corner beside the title, which keeps the banner short. Other pages keep PageHero unchanged.
export function HomeHero({ eyebrow, title, subtitle, children }: { eyebrow?: string; title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-[24px] bg-banner sm:rounded-[28px] text-cream shadow-[0_18px_40px_rgba(58,34,20,.2)]">
      <div className="relative z-10 flex min-w-0 flex-col gap-1.5 px-4 pb-1 pt-3.5 sm:gap-2.5 [--strip-pad:16px] min-[360px]:px-5 min-[360px]:[--strip-pad:20px] sm:px-8 sm:pb-6 sm:pt-7 lg:px-11 lg:pt-10 lg:w-[62%] lg:pb-10 xl:w-[60%]">
        {eyebrow && (
          <span className="inline-flex items-start gap-2 text-[clamp(11px,2.9vw,13px)] leading-normal max-lg:max-w-[68%] sm:items-center sm:gap-3 sm:text-sm font-semibold text-amber-soft">
            <span aria-hidden className="mt-[.75em] h-px w-4 shrink-0 bg-amber-soft/80 sm:mt-0 sm:w-10" />
            {eyebrow}
            <span aria-hidden className="hidden h-px w-10 shrink-0 bg-amber-soft/80 lg:block" />
          </span>
        )}
        <h1 className="font-head text-[clamp(17px,5.1vw,28px)] font-semibold leading-[1.3] max-lg:max-w-[69%] sm:leading-[1.35] sm:text-[34px] md:text-[38px] lg:text-[28px] xl:text-[35px]">{title}</h1>
        {subtitle && <p className="max-w-[560px] text-[clamp(12.5px,3.3vw,14px)] lg:max-xl:max-w-[440px] leading-[1.6] text-cream-100 sm:text-base">{subtitle}</p>}
        {children}
      </div>
      {/* One scene, repositioned by breakpoint: a second hidden copy would break the shared gradient ids. */}
      <div aria-hidden data-deco className="absolute end-0 top-0 h-[min(26vw,130px)] w-[30%] overflow-hidden rounded-es-[48px] sm:h-[160px] sm:rounded-es-[90px] lg:inset-y-0 lg:h-auto lg:w-[47%] lg:rounded-s-[100%_130%] lg:shadow-[-10px_0_40px_rgba(255,213,138,.35)]">
        <HeroScene className="block h-full w-full" />
      </div>
    </section>
  );
}
