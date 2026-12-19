import Link from "next/link";
import { GraduationCap, Map, Moon } from "lucide-react";

// Left half of the sign-in page: the site's brand and what it offers, on the same brown/amber band as the home hero.
// Brand at the top, the welcome heading in the middle, small feature chips at the bottom. Text comes from the existing
// welcome strings; the star, rings and arches are decoration only.
export function SignInShowcase({ appName, eyebrow, title, desc, features }: { appName: string; eyebrow: string; title: string; desc: string; features: string[] }) {
  const icons = [Map, GraduationCap];
  return (
    <section className="relative isolate overflow-hidden bg-brown text-cream">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#4A2E3A] to-[#E8A040]" aria-hidden />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brown-900/10 to-brown-900/90" aria-hidden />
      <StarRings />
      <Arches />

      <div className="flex h-full flex-col gap-8 px-6 py-7 sm:px-10 sm:py-9 lg:justify-between lg:gap-6 lg:py-7">
        <div className="flex flex-col gap-8 lg:gap-10">
          <Link href="/" className="flex w-fit items-center gap-3 rounded-2xl focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-amber">
            <span className="grid size-11 place-items-center rounded-[14px] bg-cream-50/10 text-amber-soft ring-1 ring-amber-soft/30">
              <Moon size={24} strokeWidth={1.8} aria-hidden />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="font-head text-[19px] font-bold">{appName}</span>
              <span className="font-ui text-[10px] font-semibold uppercase tracking-[.16em] text-amber-soft">Islamic History</span>
            </span>
          </Link>

          <div className="flex max-w-[440px] flex-col gap-3">
            <span className="w-fit rounded-full bg-amber-soft/15 px-3 py-1 text-xs font-semibold text-amber-soft ring-1 ring-amber-soft/25">{eyebrow}</span>
            <h2 className="font-head text-[26px] leading-[1.35] sm:text-[34px]">{title}</h2>
            <p className="text-sm leading-[1.8] text-cream-300">{desc}</p>
          </div>
        </div>

        <ul className="hidden list-none flex-wrap gap-2 p-0 sm:flex">
          {features.map((f, i) => {
            const Icon = icons[i % icons.length];
            return (
              <li key={f} className="flex items-center gap-2 rounded-full bg-brown-900/40 py-1.5 pe-3.5 ps-1.5 text-[13px] font-semibold ring-1 ring-amber-soft/15">
                <span className="grid size-7 place-items-center rounded-full bg-amber-soft/15 text-amber-soft">
                  <Icon size={15} strokeWidth={1.9} aria-hidden />
                </span>
                {f}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** Decorative: an eight-point star inside dashed rings, top corner. */
function StarRings() {
  return (
    <svg aria-hidden viewBox="0 0 240 240" fill="none" stroke="currentColor" className="pointer-events-none absolute -end-14 -top-14 -z-10 size-[220px] text-amber-soft sm:size-[280px]">
      <circle cx="120" cy="120" r="116" strokeOpacity=".16" strokeWidth="1.5" />
      <circle cx="120" cy="120" r="92" strokeOpacity=".24" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" />
      <g strokeOpacity=".35" strokeWidth="2" strokeLinejoin="round">
        <rect x="62" y="62" width="116" height="116" rx="6" />
        <rect x="62" y="62" width="116" height="116" rx="6" transform="rotate(45 120 120)" />
      </g>
      <circle cx="120" cy="120" r="30" strokeOpacity=".3" strokeWidth="1.5" />
    </svg>
  );
}

/** Decorative: a few pointed arches in the bottom corner (large screens only). */
function Arches() {
  const arch = (x: number, w: number, h: number) => `M${x} 200V${200 - h + w / 2}Q${x} ${200 - h} ${x + w / 2} ${200 - h - w * 0.35}Q${x + w} ${200 - h} ${x + w} ${200 - h + w / 2}V200Z`;
  return (
    <svg aria-hidden viewBox="0 0 240 200" className="pointer-events-none absolute -end-4 bottom-0 -z-10 hidden h-[170px] w-[204px] text-amber-soft lg:block">
      <g fill="currentColor" fillOpacity=".08">
        <path d={arch(10, 60, 100)} />
        <path d={arch(80, 80, 150)} />
        <path d={arch(170, 60, 100)} />
      </g>
    </svg>
  );
}
