import Link from "next/link";
import { Moon } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { getFlags } from "@/lib/flags";

export async function SiteFooter() {
  const [{ t }, flags] = await Promise.all([getMessages(), getFlags()]);
  const f = t.footer;
  const link = "underline underline-offset-[3px] hover:text-amber-soft";
  return (
    <footer className="relative mt-16 bg-gradient-to-b from-[#2A1A0E] to-[#1C1008] text-[#E9D3A6]">
      <svg viewBox="0 0 1440 70" preserveAspectRatio="none" width="100%" height="70" className="relative -top-px -mb-px block" aria-hidden>
        <path d="M0 0H1440V30C1280 70 1120 10 940 34S600 70 420 34 120 6 0 40z" fill="var(--bg)" />
      </svg>
      <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-x-16 gap-y-7 px-4 pb-8 pt-9 text-sm leading-[1.9] sm:px-8">
        <div className="flex max-w-[420px] flex-col gap-1.5">
          <span className="flex items-center gap-2.5 text-amber">
            <Moon size={26} strokeWidth={1.8} aria-hidden />
            <span className="font-head text-[22px] font-bold text-amber-soft">{t.appName}</span>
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
        <div className="flex flex-col">
          {flags.featureDonations && <Link className={`${link} font-bold text-amber`} href="/donate">{f.donate}</Link>}
        </div>
      </div>
      <div className="border-t border-amber-soft/25">
        <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-x-6 gap-y-2 px-4 py-4 font-ui text-[13px] text-[#D8BF8E] sm:px-8">
          <span>© {new Date().getFullYear()} Islamic History · ഇസ്‌ലാമിക ചരിത്രം. {f.rights}</span>
          <span>Powered by <b className="text-amber-soft">D4DX Innovations</b></span>
        </div>
      </div>
    </footer>
  );
}
