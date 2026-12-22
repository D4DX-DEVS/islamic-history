import Link from "next/link";
import { ChevronRight, Moon } from "lucide-react";
import { getMessages } from "@/i18n/server";
import { getFlags } from "@/lib/flags";
import { FooterScene } from "@/components/home/art";
import { PoweredBy } from "./powered-by";

type FooterLink = { href: string; label: string };

const Column = ({ id, title, links }: { id: string; title: string; links: FooterLink[] }) => (
  <nav aria-labelledby={id} className="lg:border-s lg:border-amber-soft/25 lg:ps-10">
    <h2 id={id} className="mb-2 font-head text-lg font-bold text-amber-soft">{title}</h2>
    <ul className="m-0 list-none p-0">
      {links.map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="group inline-flex min-h-9 items-center gap-2 underline-offset-[3px] hover:text-amber-soft hover:underline">
            <ChevronRight size={14} aria-hidden className="shrink-0 text-amber" />
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);

export async function SiteFooter() {
  const [{ t }, flags] = await Promise.all([getMessages(), getFlags()]);
  const f = t.footer;
  return (
    <footer className="mt-10 text-[#F0DDB6]">
      <FooterScene className="block h-28 w-full sm:h-40 lg:aspect-[1440/220] lg:h-auto" />
      <div className="-mt-px bg-gradient-to-b from-[#43230f] to-[#2A1409]">
        <div className="mx-auto grid max-w-[1240px] grid-cols-2 gap-x-6 gap-y-6 px-5 pb-8 pt-4 text-sm leading-[1.8] sm:px-8 lg:grid-cols-[minmax(0,1.5fr)_repeat(3,minmax(0,1fr))]">
          <div className="flex flex-col items-start gap-2 col-span-2 lg:col-span-1 lg:pe-8">
            <span className="flex items-center gap-3">
              <Moon strokeWidth={1.6} aria-hidden className="size-9 fill-amber text-amber" />
              <span className="flex flex-col leading-tight">
                <span className="font-head text-[22px] font-bold text-amber-soft">{t.appName}</span>
                <span className="font-ui text-[11px] font-semibold uppercase tracking-[.16em]">Islamic History</span>
              </span>
            </span>
            <span className="max-w-[420px]">{f.tagline}</span>
            {flags.featureDonations && <Link className="inline-flex min-h-9 items-center font-bold text-amber underline underline-offset-[3px] hover:text-amber-soft" href="/donate">{f.donate}</Link>}
          </div>
          <Column id="ft-quick" title={f.quickLinks} links={[
            { href: "/books", label: t.nav.chapters }, { href: "/explore", label: t.nav.topics },
            { href: "/search", label: t.nav.search }, { href: "/library", label: t.nav.library },
          ]} />
          <Column id="ft-resources" title={f.resources} links={[
            { href: "/explore#eras", label: f.eras }, ...(flags.featureMaps ? [{ href: "/maps", label: f.maps }] : []),
            { href: "/paths", label: f.paths }, { href: "/calendar", label: f.calendar },
          ]} />
          <Column id="ft-help" title={f.help} links={[
            { href: "/about", label: f.sources }, { href: "/contact", label: f.contact }, { href: "/settings", label: f.settings },
          ]} />
        </div>
        <div className="border-t border-amber-soft/25">
          <div className="mx-auto flex max-w-[1240px] flex-col items-center gap-2 px-5 py-4 text-center font-ui text-xs text-[#E3CB9C] sm:flex-row sm:flex-wrap sm:justify-between sm:gap-x-6 sm:px-8 sm:text-left sm:text-[13px]">
            <span>© {new Date().getFullYear()} Islamic History · {t.appName}. {f.rights}</span>
            <PoweredBy small className="hover:text-cream" nameClassName="font-bold text-amber-soft" />
          </div>
        </div>
      </div>
    </footer>
  );
}
