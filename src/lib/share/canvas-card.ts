// CLIENT-ONLY. Draws the 1080x1080 share card with the browser's own text shaping, so Malayalam (pre-base vowel signs,
// conjuncts, chillus) is correct. Do not import server modules here. See docs/seo.md for why the server route cannot do this.

export type CardInput = { quote: string; title: { ml: string; en: string }; host: string };

const SIZE = 1080, PAD = 72;
const COLORS = { cream: "#FDF3DF", brown: "#3A2214", brown600: "#6A4A32", brown500: "#8F5410", amber: "#E59A33" };
const BRAND = "ഇസ്‌ലാമിക ചരിത്രം · Islamic History";

/** Pure: greedy word wrap using a measuring function. Words wider than maxWidth are split by code point (never inside a surrogate pair). */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let cur = "";
  const push = () => { if (cur) lines.push(cur); cur = ""; };
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= maxWidth) { cur = next; continue; }
    push();
    if (measure(word) <= maxWidth) { cur = word; continue; }
    let chunk = "";
    for (const ch of Array.from(word)) {
      if (chunk && measure(chunk + ch) > maxWidth) { lines.push(chunk); chunk = ch; } else chunk += ch;
    }
    cur = chunk;
  }
  push();
  return lines;
}

function fontFamily(): string {
  try {
    const v = getComputedStyle(document.body).getPropertyValue("--font-body").trim();
    const ff = v || getComputedStyle(document.body).fontFamily;
    return ff ? `${ff}, 'Noto Serif Malayalam', serif` : "'Noto Serif Malayalam', serif";
  } catch { return "'Noto Serif Malayalam', serif"; }
}

export async function renderShareCard(input: CardInput): Promise<Blob> {
  const family = fontFamily();
  // Make sure the Malayalam + Latin glyph sets of the loaded web font are ready before measuring/drawing.
  await Promise.all(
    ["400", "700"].flatMap((w) => [`${w} 32px ${family}`].map((f) => document.fonts.load(f, `${BRAND} ${input.quote} ${input.title.ml}`).catch(() => []))),
  );
  await document.fonts.ready;

  const canvas = document.createElement("canvas");
  canvas.width = SIZE; canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("CANVAS_UNAVAILABLE");
  const font = (px: number, weight: 400 | 700) => `${weight} ${px}px ${family}`;
  const maxW = SIZE - PAD * 2;

  ctx.fillStyle = COLORS.cream; ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = COLORS.amber; ctx.fillRect(0, 0, SIZE, 24);
  ctx.textBaseline = "alphabetic";

  // Brand
  ctx.font = font(34, 700); ctx.fillStyle = COLORS.brown500; ctx.fillText(BRAND, PAD, PAD + 24 + 34);
  ctx.fillStyle = COLORS.amber; ctx.fillRect(PAD, PAD + 24 + 34 + 22, 160, 6);

  // Host (bottom)
  ctx.font = font(30, 400); ctx.fillStyle = COLORS.brown600; ctx.fillText(input.host, PAD, SIZE - PAD);

  // Title block (ml then en), laid out bottom-up above the host
  const titleLines = (txt: string, px: number, w: 400 | 700) => { ctx.font = font(px, w); return wrapText(txt, maxW, (s) => ctx.measureText(s).width); };
  const mlLines = input.title.ml ? titleLines(input.title.ml, 44, 700) : [];
  const enLines = input.title.en && input.title.en !== input.title.ml ? titleLines(input.title.en, 32, 400) : [];
  const titleH = mlLines.length * 62 + (enLines.length ? 12 + enLines.length * 44 : 0);
  let ty = SIZE - PAD - 30 - 56 - titleH;

  // Quote: shrink font until it fits in the space between brand and title
  const top = PAD + 24 + 34 + 22 + 6 + 56, bottom = ty - 40;
  let qpx = 64, qLines: string[] = [];
  for (; qpx >= 28; qpx -= 4) {
    ctx.font = font(qpx, 400);
    qLines = wrapText(`“${input.quote}”`, maxW, (s) => ctx.measureText(s).width);
    if (qLines.length * qpx * 1.5 <= bottom - top) break;
  }
  ctx.font = font(qpx, 400); ctx.fillStyle = COLORS.brown;
  qLines.forEach((ln, i) => ctx.fillText(ln, PAD, top + qpx * 1.1 + i * qpx * 1.5));

  ctx.font = font(44, 700); ctx.fillStyle = COLORS.brown600;
  mlLines.forEach((ln) => { ty += 62; ctx.fillText(ln, PAD, ty - 14); });
  ctx.font = font(32, 400);
  if (enLines.length) { ty += 12; enLines.forEach((ln) => { ty += 44; ctx.fillText(ln, PAD, ty - 10); }); }

  return await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG_FAILED"))), "image/png"));
}
