import Link from "next/link";
import { GraduationCap, Map, Moon } from "lucide-react";

type Feature = { title: string; desc: string };

// Left half of the sign-in page: the site's brand and what it offers, on the same brown/amber band as the home hero.
// Text comes from the existing welcome strings; the star, rings and arches are decoration only.
export function SignInShowcase({ appName, eyebrow, title, desc, features }: { appName: string; eyebrow: string; title: string; desc: string; features: Feature[] }) {
  const icons = [Map, GraduationCap];
  return (
    <section className="relative isolate overflow-hidden bg-brown text-cream">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#4A2E3A] to-[#E8A040]" aria-hidden />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brown-900/10 to-brown-900/90" aria-hidden />
      <StarRings />
      <Arches />

      <div className="flex h-full flex-col gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:py-12">
        <Link href="/" className="flex w-fit items-center gap-3 rounded-2xl focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-amber">
          <span className="grid size-[46px] place-items-center rounded-[14px] bg-cream-50/10 text-amber-soft ring-1 ring-amber-soft/30">
            <Moon size={26} strokeWidth={1.8} aria-hidden />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-head text-[21px] font-bold">{appName}</span>
            <span className="font-ui text-[11px] font-semibold uppercase tracking-[.16em] text-amber-soft">Islamic History</span>
          </span>
        </Link>

        <div className="flex flex-col gap-8 lg:mt-6">
        <div className="flex max-w-[480px] flex-col gap-3">
          <span className="inline-flex items-center gap-3 text-sm font-semibold text-amber-soft">
            <span aria-hidden className="h-px w-8 shrink-0 bg-amber-soft/70" />
            {eyebrow}
          </span>
          <h2 className="font-head text-[28px] leading-[1.35] sm:text-[36px]">{title}</h2>
          <p className="text-[16px] leading-[1.8] text-cream-300">{desc}</p>
        </div>

        <ul className="hidden max-w-[480px] list-none gap-3 p-0 sm:grid">
          {features.map((f, i) => {
            const Icon = icons[i % icons.length];
            return (
              <li key={f.title} className="flex items-start gap-3 rounded-2xl bg-brown-900/35 p-4 ring-1 ring-amber-soft/15 backdrop-blur-[2px]">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-soft/15 text-amber-soft">
                  <Icon size={20} strokeWidth={1.8} aria-hidden />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-semibold">{f.title}</span>
                  <span className="text-sm leading-relaxed text-cream-300">{f.desc}</span>
                </span>
              </li>
            );
          })}
        </ul>
        </div>
      </div>
    </section>
  );
}

/** Decorative: an eight-point star inside dashed rings, top corner. */
function StarRings() {
  return (
    <svg aria-hidden viewBox="0 0 240 240" fill="none" stroke="currentColor" className="pointer-events-none absolute -end-16 -top-16 -z-10 size-[260px] text-amber-soft sm:size-[320px]">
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

/** Decorative: a row of pointed arches along the bottom edge (wide screens only, where the panel is tall). */
function Arches() {
  const arch = (x: number, w: number, h: number) => `M${x} 200V${200 - h + w / 2}Q${x} ${200 - h} ${x + w / 2} ${200 - h - w * 0.35}Q${x + w} ${200 - h} ${x + w} ${200 - h + w / 2}V200Z`;
  return (
    <svg aria-hidden viewBox="0 0 400 200" preserveAspectRatio="xMidYMax meet" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 hidden h-[200px] w-full text-amber-soft lg:block">
      <g fill="currentColor" fillOpacity=".07">
        <path d={arch(20, 70, 110)} />
        <path d={arch(110, 90, 150)} />
        <path d={arch(220, 70, 110)} />
        <path d={arch(310, 60, 90)} />
      </g>
    </svg>
  );
}
