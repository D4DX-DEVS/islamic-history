// Renders the PWA icons (crescent mark on #3A2214 with #FFD58A) into public/icons. Run: node scripts/gen-icons.mjs
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const out = path.resolve("public/icons");
const BG = "#3A2214";
const FG = "#FFD58A";

/** `safe` shrinks the mark into the inner 80% circle required for maskable icons. */
function svg(size, safe) {
  const s = safe ? 0.62 : 0.78;
  const r = (size * s) / 2;
  const c = size / 2;
  // crescent = big disc minus an offset disc
  const id = "m";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="${BG}"/>
  <defs><mask id="${id}"><rect width="${size}" height="${size}" fill="#fff"/><circle cx="${c + r * 0.38}" cy="${c - r * 0.08}" r="${r * 0.82}" fill="#000"/></mask></defs>
  <circle cx="${c - r * 0.08}" cy="${c}" r="${r * 0.9}" fill="${FG}" mask="url(#${id})"/>
  <path d="M${c + r * 0.42} ${c - r * 0.5} l${r * 0.07} ${r * 0.18} l${r * 0.19} 0 l-${r * 0.15} ${r * 0.12} l${r * 0.06} ${r * 0.19} l-${r * 0.17} -${r * 0.11} l-${r * 0.17} ${r * 0.11} l${r * 0.06} -${r * 0.19} l-${r * 0.15} -${r * 0.12} l${r * 0.19} 0z" fill="${FG}"/>
</svg>`;
}

await mkdir(out, { recursive: true });
const jobs = [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
  ["apple-touch-icon.png", 180, false],
];
for (const [name, size, safe] of jobs) {
  await sharp(Buffer.from(svg(size, safe))).png().toFile(path.join(out, name));
}
await writeFile(path.join(out, "icon.svg"), svg(512, false));
console.log("icons written to", out);
