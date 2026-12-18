import Link from "next/link";
import { Moon } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { getFlags } from "@/lib/flags";
import { PoweredBy } from "./powered-by";

export async function SiteFooter() {
  const [{ t }, flags] = await Promise.all([getMessages(), getFlags()]);
  const f = t.footer;
  const link = "underline underline-offset-[3px] hover:text-amber-soft";
  return (
    <footer className="relative mt-10 sm:mt-16 bg-gradient-to-b from-[#2A1A0E] to-[#1C1008] text-[#E9D3A6]">
      <svg viewBox="0 0 1440 70" preserveAspectRatio="none" width="100%" height="70" className="relative -top-px -mb-px block h-10 sm:h-[70px]" aria-hidden>
        <path d="M0 0H1440V30C1280 70 1120 10 940 34S600 70 420 34 120 6 0 40z" fill="var(--bg)" />
      </svg>
      <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-x-6 gap-y-4 px-5 pb-6 pt-5 text-[13px] leading-[1.75] sm:flex sm:flex-wrap sm:justify-between sm:gap-x-16 sm:gap-y-7 sm:px-8 sm:pb-8 sm:pt-9 sm:text-sm sm:leading-[1.9]">
        <div className="col-span-2 flex max-w-[420px] flex-col gap-1 sm:gap-1.5">
          <span className="flex items-center gap-2.5 text-amber">
            <Moon strokeWidth={1.8} aria-hidden className="size-[22px] sm:size-[26px]" />
            <span className="font-head text-lg font-bold text-amber-soft sm:text-[22px]">{t.appName}</span>
          </span>
          <span>{f.tagline}</span>
        </div>
        <div className="flex flex-col">
          <Link className={link} href="/explore">{f.eras}</Link>
          {flags.featureMaps && <Link className={link} href="/maps">{f.maps}</Link>}
          <Link className={link} href="/paths">{f.paths}</Link>
          <Link className={link} href="/calendar">{f.calendar}</Link>
        </div>
        <div className="flex flex-col">
          <Link className={link} href="/about">{f.sources}</Link>
          <Link className={link} href="/contact">{f.contact}</Link>
          <Link className={link} href="/settings">{f.settings}</Link>
        </div>
        <div className="col-span-2 flex flex-col">
          {flags.featureDonations && <Link className={`${link} font-bold text-amber`} href="/donate">{f.donate}</Link>}
        </div>
      </div>
      <div className="border-t border-amber-soft/25">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-1 px-5 py-3 text-center font-ui text-xs text-[#D8BF8E] sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-x-6 sm:gap-y-2 sm:px-8 sm:py-4 sm:text-left sm:text-[13px]">
          <span>© {new Date().getFullYear()} Islamic History · ഇസ്‌ലാമിക ചരിത്രം. {f.rights}</span>
          <PoweredBy small className="hover:text-cream" nameClassName="font-bold text-amber-soft" />
        </div>
      </div>
    </footer>
  );
}
