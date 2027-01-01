import * as React from "react";
import Image from "next/image";
import { BookOpen, Castle, Flag, Handshake, Moon, Sailboat, ScrollText, Swords, TreePalm, type LucideIcon } from "lucide-react";
import { Arch, Dome, FeatureArt, Palm } from "@/components/home/art";
import type { PersonCategory } from "@/lib/content/types";
import { cn } from "@/lib/utils";

// Decorative pictures for the Explore page. Apart from the era pictures (public/eras) they are inline SVG like the home page art. All are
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

// ── Objects beside people (100 x 80). Chosen by the person's category, never to depict the person; `i` only varies them along the list. ──
const Scroll = () => (
  <>
    <path d="M24 14H74C70 30 78 48 74 66H24C28 48 20 30 24 14Z" fill="#f3d08c" stroke="#b9792e" strokeWidth="1.5" />
    <path d="M32 26H66M32 33H67M32 40H65M33 47H68M33 54H60" stroke="#a5713a" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
    <rect x="17" y="8" width="64" height="10" rx="5" fill="#dca14e" stroke="#9a5f22" strokeWidth="1.5" /><rect x="17" y="62" width="64" height="10" rx="5" fill="#dca14e" stroke="#9a5f22" strokeWidth="1.5" />
  </>
);
const Quill = () => (
  <>
    <path d="M82 6C58 8 44 26 42 52C60 48 80 32 82 6Z" fill="#c8792f" /><path d="M82 6C64 22 50 38 40 62" fill="none" stroke="#fbe0ad" strokeWidth="2" strokeLinecap="round" />
    <path d="M52 30L62 27M48 40L64 36" stroke="#8a4a1c" strokeWidth="1.2" />
    <path d="M28 54H52V60C60 62 60 74 52 74H28C20 74 20 62 28 60Z" fill="#3a2a22" /><rect x="26" y="51" width="28" height="5" rx="2.5" fill="#6b4a32" />
  </>
);
const sword = (
  <g>
    <path d="M18 6L66 50L60 56Z" fill="#b9bcc0" /><path d="M18 6L66 50L63 53Z" fill="#8a8e94" /><path d="M54 62L72 44" stroke="#9a5f22" strokeWidth="5" strokeLinecap="round" />
    <path d="M65 54L78 67" stroke="#6b3a18" strokeWidth="6" strokeLinecap="round" /><circle cx="80" cy="69" r="4" fill="#dca14e" />
  </g>
);
const CrossedSwords = () => <>{sword}<g transform="translate(100 0) scale(-1 1)">{sword}</g></>;
const Helmet = () => (
  <>
    <path d="M50 4V14" stroke="#dca14e" strokeWidth="4" strokeLinecap="round" /><path d="M20 58C18 30 34 12 50 12S82 30 80 58Z" fill="#9a9690" /><path d="M50 12C66 12 82 30 80 58H62C64 36 60 20 50 12Z" fill="#6f6b66" />
    <path d="M18 54H82V64H18Z" fill="#dca14e" /><path d="M46 54H54V74L50 78L46 74Z" fill="#b9792e" /><path d="M18 64H32V74C26 74 20 70 18 64ZM82 64H68V74C74 74 80 70 82 64Z" fill="#7d7973" />
  </>
);
const Scales = () => (
  <>
    <path d="M50 10V66M22 20C36 14 64 14 78 20" fill="none" stroke="#a5651f" strokeWidth="4" strokeLinecap="round" /><circle cx="50" cy="10" r="4.5" fill="#dca14e" />
    <path d="M22 21L10 48M22 21L34 48M78 21L66 48M78 21L90 48" stroke="#a5651f" strokeWidth="1.5" /><path d="M8 48H36C34 60 10 60 8 48ZM64 48H92C90 60 66 60 64 48Z" fill="#dca14e" stroke="#9a5f22" strokeWidth="1.2" />
    <path d="M36 72C38 64 62 64 64 72Z" fill="#a5651f" />
  </>
);
const draw = (Art: () => React.JSX.Element) => <svg aria-hidden viewBox="0 0 100 80" className="size-full"><Art /></svg>;
const book = <FeatureArt name="quran" className="size-full" />, lantern = <FeatureArt name="lantern" className="size-full" />, books = <FeatureArt name="books" className="size-full" />;
const scroll = draw(Scroll), quill = draw(Quill), scales = draw(Scales), helmet = draw(Helmet), swords = draw(CrossedSwords);
const FAITH = [lantern, scroll, book];
const PERSON: Record<PersonCategory, React.ReactNode[]> = {
  PROPHET: FAITH, SAHABA: FAITH, AHL_BAYT: FAITH,
  CALIPH: [scales, scroll], RULER: [scroll, swords, helmet], SCHOLAR: [quill, books], SCIENTIST: [books, scales, quill], KERALA_FIGURE: [books, lantern], OTHER: [scroll, lantern],
};

const tile = "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-amber-pale/45 text-[color:var(--icon-amber)]";

export const PersonPicture = ({ category, i }: { category: PersonCategory; i: number }) => {
  const list = PERSON[category];
  return <span aria-hidden data-deco className={cn(tile, "h-[60px] w-[76px] p-1.5 max-sm:h-10 max-sm:w-full max-sm:rounded-lg max-sm:p-1")}>{list[i % list.length]}</span>;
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
