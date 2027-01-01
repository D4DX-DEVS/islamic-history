import * as React from "react";
import Image from "next/image";
import { BookOpen, Castle, Flag, Handshake, Moon, Sailboat, ScrollText, Swords, TreePalm, type LucideIcon } from "lucide-react";
import { Arch, Dome, Palm } from "@/components/home/art";
import type { PersonCategory } from "@/lib/content/types";
import { cn } from "@/lib/utils";

// Decorative pictures for the Explore page. Apart from the era and people pictures (public/eras, public/people) they are inline SVG like the home page art. All are
// hidden from assistive technology, and removed in Simple mode (data-deco).

// ── Era pictures ──
const SAND = "#e3bd84", SHADE = "#a5713a", GOLD = "#e0a13a";

const SandMosque = () => (
  <>
    <rect x="28" y="52" width="66" height="34" fill={SAND} /><rect x="44" y="42" width="34" height="14" fill="#efd3a2" /><Dome x={61} y={43} r={16} fill={GOLD} />
    <Dome x={35} y={53} r={6} fill={GOLD} /><Dome x={87} y={53} r={6} fill={GOLD} /><rect x="26" y="51" width="70" height="3" fill="#f6e2ba" />
    <Arch x={52} y={87} w={18} h={29} fill="#7a4a22" />{[33, 42, 73, 83].map((x) => <Arch key={x} x={x} y={86} w={7} h={18} fill={SHADE} />)}
    <rect y="85" width="100" height="15" fill="#f0dcb6" /><path d="M52 86H70L80 100H42Z" fill="#fbeed2" />
    <Palm x={14} y={92} s={0.28} trunk="#7a4a20" leaf="#5f7a35" />
  </>
);
/** Wall top with square battlements, from x to x + w. */
const battlements = (x: number, y: number, w: number, t = 5) => Array.from({ length: Math.ceil(w / (t * 2)) }, (_, i) => `M${x + i * t * 2} ${y}h${t}v${-t}h${-t}Z`).join("");
/** Eras with a picture in public/eras; any other era (added later in the CMS) gets the drawn mosque. */
const ERA_PICTURES = new Set(["pre-islamic-arabia", "prophetic-era", "rashidun", "umayyad", "abbasid", "andalus"]);

export function EraPicture({ slug, className }: { slug: string; className?: string }) {
  if (ERA_PICTURES.has(slug)) return <Image src={`/eras/${slug}.webp`} alt="" data-deco width={384} height={384} unoptimized className={cn("object-cover", className)} />;
  return (
    <svg aria-hidden data-deco viewBox="0 0 100 100" preserveAspectRatio="xMidYMax slice" className={className}>
      <defs><linearGradient id="ep-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fb2d6" /><stop offset=".8" stopColor="#dcebf0" /></linearGradient></defs>
      <rect width="100" height="100" fill="url(#ep-sky)" />
      <SandMosque />
    </svg>
  );
}

/** Banner, end side: fort and palms at sunset behind a curved gold edge. */
export function ExploreScene({ className }: { className?: string }) {
  return (
    <svg aria-hidden data-deco viewBox="0 0 560 140" preserveAspectRatio="xMaxYMid slice" className={className}>
      <defs>
        <linearGradient id="xs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c98a58" /><stop offset=".55" stopColor="#f6c27c" /><stop offset="1" stopColor="#ffe0a4" /></linearGradient>
        <radialGradient id="xs-sun"><stop offset="0" stopColor="#fffbe9" /><stop offset=".22" stopColor="#ffeebb" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" /></radialGradient>
        <linearGradient id="xs-wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#eec283" /><stop offset="1" stopColor="#a86c34" /></linearGradient>
        <linearGradient id="xs-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e59a33" stopOpacity="0" /><stop offset=".45" stopColor="#e59a33" /><stop offset="1" stopColor="#ffd58a" /></linearGradient>
        <clipPath id="xs-clip"><path d="M0 0C120 0 110 140 230 140H560V0Z" /></clipPath>
      </defs>
      <g clipPath="url(#xs-clip)">
        <rect width="560" height="140" fill="url(#xs-sky)" />
        <circle cx="200" cy="58" r="78" fill="url(#xs-sun)" /><circle cx="200" cy="58" r="11" fill="#fffbe9" />
        <path d="M90 104C150 84 210 98 280 92S420 80 560 92V140H90Z" fill="#a8743a" opacity=".55" />
        <g fill="url(#xs-wall)">
          <rect x="290" y="84" width="270" height="56" /><path d={battlements(290, 84.5, 270, 6)} />
          <rect x="336" y="58" width="42" height="82" /><path d={battlements(336, 58.5, 42, 5)} />
          <rect x="430" y="44" width="52" height="96" /><path d={battlements(430, 44.5, 52, 5.8)} />
          <rect x="506" y="22" width="54" height="118" /><path d={battlements(506, 22.5, 54, 6)} />
        </g>
        <g fill="#6b3a18" opacity=".75">
          {[346, 362, 442, 464, 518, 538].map((x, i) => <rect key={x} x={x} y={[70, 70, 58, 58, 40, 40][i]} width="5" height="12" rx="2.5" />)}
          <Arch x={396} y={140} w={24} h={36} fill="#5a2f12" />
        </g>
        <path d="M150 140C230 118 330 130 560 126V140Z" fill="#7a4a20" />
        <Palm x={262} y={134} s={0.44} trunk="#5a2f12" leaf="#4c5526" /><Palm x={298} y={138} s={0.26} trunk="#5a2f12" leaf="#4c5526" /><Palm x={410} y={138} s={0.6} trunk="#4a2611" leaf="#434c20" />
      </g>
      <path d="M0 0C120 0 110 140 230 140" fill="none" stroke="url(#xs-gold)" strokeWidth="8" />
    </svg>
  );
}

// ── Objects beside people (public/people), in the order the cards show them. They decorate the card, they do not describe the person;
// prophets, companions and the Prophet's family never get the swords or the helmet. ──
const OBJECTS = ["scroll-1", "scroll-2", "quill", "swords", "book", "scales", "helmet", "open-book", "dome", "feather", "lantern", "books"];
const PEACEFUL: Partial<Record<string, string>> = { swords: "lantern", helmet: "open-book" };
const REVERED: PersonCategory[] = ["PROPHET", "SAHABA", "AHL_BAYT"];

const tile = "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-amber-pale/45 text-[color:var(--icon-amber)]";

export const PersonPicture = ({ category, i }: { category: PersonCategory; i: number }) => {
  const object = OBJECTS[i % OBJECTS.length];
  const name = (REVERED.includes(category) && PEACEFUL[object]) || object;
  return <Image src={`/people/${name}.webp`} alt="" data-deco width={440} height={332} unoptimized className="h-16 w-[84px] shrink-0 rounded-xl object-cover max-sm:h-auto max-sm:w-full max-sm:rounded-lg" />;
};

/** Line icon on a soft amber tile (dynasties, and the links at the end of the page). */
export const IconTile = ({ icon: Icon, large = false }: { icon: LucideIcon; large?: boolean }) => (
  <span aria-hidden data-deco className={cn(tile, large ? "size-14 max-sm:size-11" : "h-10 w-[52px] max-sm:size-7 max-sm:rounded-lg")}>
    <Icon size={large ? 30 : 22} strokeWidth={1.7} className={large ? "max-sm:size-6" : "max-sm:size-4"} />
  </span>
);

// Event icons follow the event's own slug; anything unmatched takes the next neutral icon.
const EVENT: [RegExp, LucideIcon][] = [
  [/hijra|expulsion/, Sailboat], [/battle|attack|crusade|invasion/, Swords], [/conquest|fall|capture|surrender|destruction|founding/, Castle],
  [/pledge|treaty|agreement|marriage/, Handshake], [/miraj|birth|fasting/, Moon], [/prophethood|revelation|law/, BookOpen], [/journey|farewell/, TreePalm], [/accept/, Flag],
];
export function EventIcon({ slug }: { slug: string }) {
  const Icon = EVENT.find(([re]) => re.test(slug))?.[1] ?? ScrollText;
  return <span aria-hidden data-deco className="grid w-12 shrink-0 place-items-center text-[color:var(--icon-amber)] max-sm:w-auto"><Icon size={28} strokeWidth={1.6} className="fill-amber/25 max-sm:size-5" /></span>;
}
