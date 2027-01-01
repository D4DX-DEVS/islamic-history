import * as React from "react";
import { cn } from "@/lib/utils";

// Decorative illustrations for the home page and footer. Inline SVG: crisp at every size, no image requests, no outside
// licences. All are hidden from assistive technology. Gradient ids carry a prefix per drawing, so drawings can share a page.

const FROND = "M0 0C18-24 58-28 92 10C78 2 70 4 64 3C54-4 48 0 42-3C30-6 24 0 0 0Z";
const FRONDS: [angle: number, scale: number][] = [[-8, 1], [28, 0.92], [62, 0.72], [-46, 0.9], [-84, 0.7]];

/** Palm tree with its foot at (x, y). */
export function Palm({ x, y, s = 1, trunk = "#4a2611", leaf = "#3d2a12" }: { x: number; y: number; s?: number; trunk?: string; leaf?: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-9 0C-4-60 2-120 14-186L22-185C14-120 10-60 11 0Z" fill={trunk} />
      <g transform="translate(18 -188)" fill={leaf}>
        {FRONDS.map(([a, k]) => <path key={`r${a}`} d={FROND} transform={`rotate(${a}) scale(${k})`} />)}
        {FRONDS.map(([a, k]) => <path key={`l${a}`} d={FROND} transform={`scale(-1 1) rotate(${a}) scale(${k})`} />)}
      </g>
    </g>
  );
}

/** Camel silhouette facing right, about 100 x 80 units. */
const Camel = ({ x, y, s = 1, fill = "#5a3012" }: { x: number; y: number; s?: number; fill?: string }) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    fill={fill}
    d="M14 44C16 34 26 32 32 30C38 15 48 13 54 28C58 33 64 36 68 36C74 36 76 28 78 18C79 11 84 8 90 10L97 14C98 17 96 19 93 19L87 19C86 29 83 41 74 47C71 49 69 50 68 52L69 79L65 79L63 55L60 55L59 79L55 79L56 53C46 55 36 54 30 51L31 62L30 79L26 79L26 62L23 55L21 64L22 79L18 79L17 62L17 51C15 53 14 58 12 61C11 54 12 48 14 44Z"
  />
);

/** Dome with a finial; (x, y) is the middle of its base. */
export const Dome = ({ x, y, r, fill, gold = "#ffd58a" }: { x: number; y: number; r: number; fill: string; gold?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${r / 50})`}>
    <path d="M-46 0C-64-34-34-62 0-84C34-62 64-34 46 0Z" fill={fill} />
    <path d="M0-84V-106" stroke={gold} strokeWidth="4" strokeLinecap="round" />
    <circle cx="0" cy="-94" r="4.5" fill={gold} />
  </g>
);

export const Arch = ({ x, y, w, h, fill }: { x: number; y: number; w: number; h: number; fill: string }) => (
  <path d={`M${x} ${y}V${y - h * 0.6}Q${x} ${y - h * 0.88} ${x + w / 2} ${y - h}Q${x + w} ${y - h * 0.88} ${x + w} ${y - h * 0.6}V${y}Z`} fill={fill} />
);

function Minaret({ x, y, h, w = 20, fill, cap }: { x: number; y: number; h: number; w?: number; fill: string; cap: string }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h} width={w} height={h} fill={fill} />
      <rect x={x - w * 0.78} y={y - h * 0.62} width={w * 1.56} height={w * 0.3} rx="2" fill={cap} />
      <rect x={x - w * 0.78} y={y - h} width={w * 1.56} height={w * 0.3} rx="2" fill={cap} />
      <rect x={x - w * 0.36} y={y - h - w * 1.1} width={w * 0.72} height={w * 1.1} fill={fill} />
      <Dome x={x} y={y - h - w * 1.1} r={w * 0.48} fill={cap} />
      <Arch x={x - w * 0.16} y={y - h * 0.72} w={w * 0.32} h={w * 0.9} fill="#8a4a1c" />
      <Arch x={x - w * 0.16} y={y - h * 0.36} w={w * 0.32} h={w * 0.9} fill="#8a4a1c" />
    </g>
  );
}

/** Hero: mosque at sunset among dunes and palms. */
export function HeroScene({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 720 420" preserveAspectRatio="xMaxYMax slice" className={className}>
      <defs>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b3540" /><stop offset=".4" stopColor="#b5653f" /><stop offset=".72" stopColor="#f0ac5c" /><stop offset="1" stopColor="#ffd792" />
        </linearGradient>
        <radialGradient id="hs-sun"><stop offset="0" stopColor="#fff3cf" /><stop offset=".25" stopColor="#ffe0a0" stopOpacity=".85" /><stop offset="1" stopColor="#ffc56b" stopOpacity="0" /></radialGradient>
        <linearGradient id="hs-gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#a5601a" /><stop offset=".38" stopColor="#ffd98c" /><stop offset=".6" stopColor="#e59a33" /><stop offset="1" stopColor="#8f5410" /></linearGradient>
        <linearGradient id="hs-wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#f7d9a4" /><stop offset=".55" stopColor="#e6b878" /><stop offset="1" stopColor="#b97f45" /></linearGradient>
        <linearGradient id="hs-door" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a3d17" /><stop offset="1" stopColor="#e08a2c" /></linearGradient>
        <linearGradient id="hs-dune1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3bd70" /><stop offset="1" stopColor="#b56c2b" /></linearGradient>
        <linearGradient id="hs-dune2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c97f35" /><stop offset=".5" stopColor="#f0b566" /><stop offset="1" stopColor="#8f5410" /></linearGradient>
      </defs>
      <rect width="720" height="420" fill="url(#hs-sky)" />
      <circle cx="250" cy="250" r="190" fill="url(#hs-sun)" />
      <g fill="#fff0cf" opacity=".32">
        <path d="M60 92q50-16 104-4q42-14 88 4q-94 12-192 0z" /><path d="M300 58q40-12 84-2q34-8 62 4q-76 9-146-2z" />
      </g>
      <path d="M0 268L70 214L118 240L190 186L262 246L330 208L402 252L486 200L560 244L640 206L720 240V340H0Z" fill="#a8603f" opacity=".5" />
      <path d="M0 292L90 250L170 280L270 236L350 278L460 244L580 284L720 250V360H0Z" fill="#8f4c2c" opacity=".5" />

      <g>
        <Minaret x={576} y={330} h={212} w={26} fill="url(#hs-wall)" cap="#c9822f" />
        <Minaret x={318} y={330} h={124} w={17} fill="url(#hs-wall)" cap="#c9822f" />
        <rect x="336" y="258" width="222" height="76" fill="url(#hs-wall)" />
        <rect x="380" y="222" width="122" height="40" fill="url(#hs-wall)" />
        <Dome x={441} y={222} r={56} fill="url(#hs-gold)" />
        <rect x="376" y="218" width="130" height="8" rx="3" fill="#fbe3b5" />
        <Dome x={358} y={258} r={19} fill="url(#hs-gold)" />
        <Dome x={526} y={258} r={19} fill="url(#hs-gold)" />
        <rect x="332" y="255" width="230" height="7" rx="3" fill="#fbe3b5" />
        <Arch x={422} y={334} w={38} h={66} fill="url(#hs-door)" />
        {[346, 370, 394, 472, 496, 520].map((x) => <Arch key={x} x={x} y={330} w={17} h={46} fill="url(#hs-door)" />)}
        {[392, 412, 460, 480].map((x) => <Arch key={x} x={x} y={253} w={9} h={18} fill="#8a4a1c" />)}
      </g>

      <path d="M0 340C120 296 240 316 360 332S600 322 720 300V420H0Z" fill="url(#hs-dune1)" />
      <Palm x={262} y={340} s={0.46} trunk="#6b3a18" leaf="#5a3a17" />
      <Palm x={648} y={398} s={1.42} />
      <Palm x={706} y={404} s={0.94} trunk="#3a1d0c" leaf="#33220e" />
      <path d="M0 390C140 336 260 402 400 376S620 348 720 380V420H0Z" fill="url(#hs-dune2)" />
      <path d="M400 376C480 362 560 356 640 364C560 366 480 378 430 400Z" fill="#fff0cf" opacity=".22" />
    </svg>
  );
}

/** Footer: dunes at sunset, palms on the left and a small caravan on the right, ending in the footer's own brown. */
export function FooterScene({ className }: { className?: string }) {
  return (
    <svg aria-hidden data-deco viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" className={className}>
      <defs>
        <linearGradient id="fs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--bg)" }} /><stop offset="1" style={{ stopColor: "var(--sky)" }} /></linearGradient>
        <radialGradient id="fs-sun"><stop offset="0" stopColor="#fffbe9" /><stop offset=".3" stopColor="#ffe6a6" /><stop offset="1" stopColor="#ffd27a" stopOpacity="0" /></radialGradient>
        <linearGradient id="fs-d1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f7cf8a" /><stop offset="1" stopColor="#e2a354" /></linearGradient>
        <linearGradient id="fs-d2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dd9845" /><stop offset="1" stopColor="#a5601f" /></linearGradient>
      </defs>
      <rect width="1440" height="220" fill="url(#fs-sky)" />
      <circle cx="1000" cy="104" r="100" fill="url(#fs-sun)" />
      <circle cx="1000" cy="104" r="34" fill="#fff3cd" />
      <path d="M0 130C160 70 300 84 460 116S760 60 900 104S1240 74 1440 110V220H0Z" fill="url(#fs-d1)" />
      <path d="M0 158C200 100 360 132 560 150S860 104 1040 146S1300 120 1440 142V220H0Z" fill="url(#fs-d2)" />
      <Camel x={1096} y={92} s={0.62} /><Camel x={1164} y={90} s={0.66} /><Camel x={1236} y={92} s={0.6} />
      <Palm x={78} y={196} s={0.78} trunk="#5a2f12" leaf="#4a2a10" />
      <Palm x={34} y={200} s={0.5} trunk="#5a2f12" leaf="#4a2a10" />
      <Palm x={132} y={200} s={0.4} trunk="#5a2f12" leaf="#4a2a10" />
      <path d="M0 194C220 156 420 176 660 188S1120 150 1440 184V221H0Z" fill="#43230f" />
    </svg>
  );
}

const Shadow = ({ cx = 100, cy = 134, rx = 78 }: { cx?: number; cy?: number; rx?: number }) => <ellipse cx={cx} cy={cy} rx={rx} ry="8" fill="#8f5410" opacity=".16" />;

function QuranArt() {
  return (
    <>
      <Shadow />
      <path d="M52 132L122 88L132 96L70 136Z" fill="#8a4d1d" /><path d="M148 132L78 88L68 96L130 136Z" fill="#b06a2c" />
      <path d="M12 62L100 96L188 62L186 74L100 108L14 74Z" fill="#a5601f" />
      <path d="M100 94C80 70 48 56 14 62L20 26C54 22 82 36 100 58Z" fill="#fff7e2" stroke="#d9a457" strokeWidth="1.5" />
      <path d="M100 94C120 70 152 56 186 62L180 26C146 22 118 36 100 58Z" fill="#fff1d0" stroke="#d9a457" strokeWidth="1.5" />
      <g fill="none" stroke="#b98a4e" strokeWidth="1.8" strokeLinecap="round" opacity=".75">
        <path d="M30 34C54 32 74 42 90 57" /><path d="M28 42C52 40 73 50 90 66" /><path d="M27 50C51 48 72 58 90 74" />
        <path d="M170 34C146 32 126 42 110 57" /><path d="M172 42C148 40 127 50 110 66" /><path d="M173 50C149 48 128 58 110 74" />
      </g>
      <path d="M100 58V96" stroke="#c98a3a" strokeWidth="2" />
    </>
  );
}

function CalendarArt() {
  return (
    <>
      <Shadow rx={70} />
      <path d="M150 30L176 126L160 132Z" fill="#c98a3a" />
      <path d="M44 26L150 30L160 132L30 128Z" fill="#fffaf0" stroke="#e3bd80" strokeWidth="1.5" />
      <path d="M30 118L160 122L160 132L30 128Z" fill="#c98a3a" />
      <path d="M43 34L151 38L153 56L41 52Z" fill="#e59a33" />
      <g fill="#dcb27a">
        {[0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5].map((c) => (
          <rect key={`${r}${c}`} x={48 - r * 1.6 + c * (16.4 + r * 0.5)} y={62 + r * 13.6 + c * 0.5} width="10" height="7.5" rx="1.6" fill={r === 1 && c === 3 ? "#8f3b1b" : undefined} />
        )))}
      </g>
      <g fill="none" stroke="#8a5a2a" strokeWidth="3" strokeLinecap="round">{[58, 78, 98, 118, 138].map((x) => <path key={x} d={`M${x} 34C${x - 5} 14 ${x + 9} 14 ${x + 4} 34`} />)}</g>
    </>
  );
}

function LanternArt() {
  return (
    <>
      <defs>
        <radialGradient id="la-glow"><stop offset="0" stopColor="#ffe08a" stopOpacity=".95" /><stop offset="1" stopColor="#ffc56b" stopOpacity="0" /></radialGradient>
        <linearGradient id="la-metal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6d3a12" /><stop offset=".45" stopColor="#d99a47" /><stop offset="1" stopColor="#5a2f12" /></linearGradient>
      </defs>
      <circle cx="100" cy="82" r="70" fill="url(#la-glow)" />
      <Shadow cy={140} rx={40} />
      <circle cx="100" cy="12" r="7" fill="none" stroke="#8a5a2a" strokeWidth="3" />
      <path d="M100 19C96 32 78 38 72 50H128C122 38 104 32 100 19Z" fill="url(#la-metal)" />
      <rect x="66" y="49" width="68" height="7" rx="3" fill="#8f5410" />
      <path d="M70 56H130L124 120H76Z" fill="#ffd36e" /><path d="M86 56H114L111 120H89Z" fill="#fff0b8" />
      <path d="M100 74C110 88 108 100 100 102C92 100 90 88 100 74Z" fill="#f08a24" />
      <g fill="none" stroke="#7a4415" strokeWidth="3"><path d="M70 56L76 120M88 56L91 120M112 56L109 120M130 56L124 120" /><path d="M70 74Q79 60 88 74Q100 58 112 74Q121 60 130 74" strokeWidth="2" /></g>
      <path d="M72 120H128L134 138H66Z" fill="url(#la-metal)" />
    </>
  );
}

function BooksArt() {
  const book = (x: number, y: number, w: number, cover: string, key: string) => (
    <g key={key}>
      <rect x={x} y={y} width={w} height="27" rx="5" fill={cover} />
      <path d={`M${x + w - 5} ${y + 5}H${x + 26}V${y + 22}H${x + w - 5}Z`} fill="#f8e3b6" />
      <path d={`M${x + 28} ${y + 10}H${x + w - 6}M${x + 28} ${y + 14}H${x + w - 6}M${x + 28} ${y + 18}H${x + w - 6}`} stroke="#d9b377" strokeWidth="1" />
      <path d={`M${x + 8} ${y + 1}V${y + 26}M${x + 17} ${y + 1}V${y + 26}`} stroke="#e9b45c" strokeWidth="2.2" />
    </g>
  );
  return (
    <>
      <Shadow cx={106} cy={136} rx={84} />
      {book(46, 106, 138, "#6b3414", "a")}{book(56, 79, 124, "#8a4a1e", "b")}{book(50, 52, 128, "#5a2a10", "c")}{book(62, 25, 112, "#9a5723", "d")}
      <rect x="10" y="112" width="52" height="23" rx="4" fill="#a5601f" /><path d="M58 116H26V131H58Z" fill="#f8e3b6" /><path d="M17 113V134" stroke="#ffd58a" strokeWidth="2" />
    </>
  );
}

const FEATURE = { quran: QuranArt, calendar: CalendarArt, lantern: LanternArt, books: BooksArt };
export type FeatureArtName = keyof typeof FEATURE;

/** Picture on the right of a home feature card. */
export function FeatureArt({ name, className }: { name: FeatureArtName; className?: string }) {
  const Art = FEATURE[name];
  return <svg aria-hidden data-deco viewBox="0 0 200 150" className={className}><Art /></svg>;
}

// ── Era pictures (240 x 100). Chosen by era slug; any other era gets the general skyline. ──
const Kaaba = () => (
  <>
    <Minaret x={36} y={80} h={44} w={6} fill="#efcb94" cap="#d9a457" /><Minaret x={206} y={80} h={48} w={6} fill="#efcb94" cap="#d9a457" />
    <rect x="0" y="66" width="240" height="18" fill="#efcf9c" />
    {Array.from({ length: 16 }, (_, i) => <Arch key={i} x={3 + i * 15} y={84} w={9} h={13} fill="#d3a062" />)}
    <rect x="0" y="82" width="240" height="18" fill="#fbeccb" />
    <ellipse cx="128" cy="91" rx="62" ry="5" fill="#8f5410" opacity=".22" />
    <path d="M88 26L112 20V92L88 86Z" fill="#17110d" /><path d="M112 20L164 25V88L112 92Z" fill="#2b211a" />
    <path d="M88 39L112 34V41L88 45Z" fill="#c98a3a" /><path d="M112 34L164 38V45L112 41Z" fill="#e9b45c" />
    <path d="M142 58L154 58.6V84L142 85Z" fill="#e9b45c" />
  </>
);
const GreenDome = () => (
  <>
    <Minaret x={196} y={90} h={62} w={11} fill="#f3e2bf" cap="#c9a063" />
    <rect x="60" y="68" width="124" height="32" fill="#f3e2bf" /><rect x="84" y="56" width="72" height="16" fill="#dfe5c4" />
    <Dome x={120} y={57} r={31} fill="#3c7d54" /><path d="M99 50C96 34 108 22 116 14C106 28 105 40 108 54Z" fill="#8cc49a" opacity=".55" />
    <Dome x={72} y={68} r={9} fill="#c7cfae" /><Dome x={170} y={68} r={9} fill="#c7cfae" />
    {[66, 84, 102, 120, 138, 156].map((x) => <Arch key={x} x={x} y={100} w={11} h={21} fill="#c39a5e" />)}
  </>
);
const Caravan = () => (
  <>
    <circle cx="196" cy="36" r="13" fill="#fff0c4" />
    <path d="M0 66C50 40 90 56 130 64S200 48 240 58V100H0Z" fill="#e9ae62" />
    <path d="M0 86C60 68 120 82 240 74V100H0Z" fill="#b9702d" />
    <Camel x={70} y={41} s={0.5} fill="#4a2611" /><Camel x={118} y={40} s={0.52} fill="#4a2611" /><Camel x={168} y={39} s={0.5} fill="#4a2611" />
  </>
);
const KeralaMosque = () => (
  <>
    <Palm x={36} y={94} s={0.36} trunk="#7a4a20" leaf="#5f7a35" /><Palm x={196} y={94} s={0.4} trunk="#7a4a20" leaf="#4f6c2e" /><Palm x={222} y={96} s={0.3} trunk="#7a4a20" leaf="#5f7a35" />
    <path d="M0 88C80 80 160 82 240 88V100H0Z" fill="#9fae5a" />
    <rect x="70" y="66" width="98" height="26" fill="#fbeccb" /><rect x="88" y="42" width="62" height="14" fill="#e9cf9c" />
    <path d="M52 70L78 53H160L186 70Z" fill="#a5522a" /><path d="M74 45L96 26H142L164 45Z" fill="#b9633a" /><path d="M96 26L119 15L142 26Z" fill="#8f4322" />
    <path d="M119 15V6" stroke="#c98a3a" strokeWidth="2" strokeLinecap="round" />
    {[78, 95, 129, 146].map((x) => <rect key={x} x={x} y="74" width="9" height="18" rx="1.5" fill="#7a4419" />)}<Arch x={111} y={92} w={13} h={21} fill="#5a2f12" />
  </>
);
const Skyline = () => (
  <>
    <circle cx="70" cy="42" r="14" fill="#fff0c4" />
    <path d="M0 74C60 52 130 66 240 58V100H0Z" fill="#edb970" />
    <Minaret x={206} y={90} h={56} w={9} fill="#d9a05a" cap="#a5601f" /><rect x="120" y="60" width="76" height="32" fill="#dba765" /><Dome x={158} y={61} r={21} fill="#b9702d" />
    {[126, 141, 167, 182].map((x) => <Arch key={x} x={x} y={92} w={9} h={18} fill="#8a4a1c" />)}<Arch x={152} y={92} w={12} h={24} fill="#8a4a1c" />
    <path d="M0 92C80 80 160 92 240 84V100H0Z" fill="#c07a35" />
  </>
);
const ERA: Record<string, () => React.JSX.Element> = { "prophetic-era": Kaaba, "pre-islamic-arabia": Caravan, seerah: GreenDome, rashidun: Caravan, kerala: KeralaMosque };

/** Picture on the right of an era row; fades into the card on its left edge. */
export function EraArt({ slug, className }: { slug: string; className?: string }) {
  const Art = ERA[slug] ?? Skyline;
  const id = `era-${slug}`;
  return (
    <svg aria-hidden data-deco viewBox="0 0 240 100" preserveAspectRatio="xMaxYMax slice" className={cn("[mask-image:linear-gradient(to_right,transparent,#000_38%)]", className)}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--era-sky)" }} /><stop offset="1" style={{ stopColor: "var(--era-glow)" }} /></linearGradient></defs>
      <rect width="240" height="100" fill={`url(#${id})`} />
      <Art />
    </svg>
  );
}
