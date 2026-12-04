// Article body contract helpers: Zod schema, inline-format parser, translator merge rule, diff and reading-time estimate.
// Pure (no server-only / Next imports) so the editor (client) and the server share one implementation.
import { z } from "zod";
import type { Block, L10n } from "@/lib/content/types";

export const MAX_BLOCKS = 300;
export const MAX_TEXT = 20_000;
export const MAX_BODY_BYTES = 600_000;

// ───────────── URL helpers ─────────────
const YT_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

/** Video id of a YouTube URL, only for the allow-listed hosts (never a look-alike host). */
export function youtubeId(raw: string): string | null {
  let u: URL;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "https:" || !YT_HOSTS.has(u.hostname.toLowerCase())) return null;
  let id: string | null = null;
  if (u.hostname === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
  else if (u.pathname === "/watch") id = u.searchParams.get("v");
  else { const m = /^\/(?:embed|shorts|live|v)\/([^/]+)/.exec(u.pathname); id = m ? m[1] : null; }
  return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
}
export const youtubeEmbedUrl = (id: string) => `https://www.youtube-nocookie.com/embed/${id}`;

/** Site-relative path or http(s) URL. Rejects javascript:, data:, protocol-relative etc. */
export function isSafeUrl(u: string): boolean {
  if (/[\u0000-\u001f\u007f]/.test(u)) return false; // control chars (tab/newline are stripped by URL parsers and can hide a scheme or host)
  if (/^\/(?![\/\\])[^\s]*$/.test(u) || /^#[^\s]*$/.test(u)) return true; // "/\evil.com" is treated as "//evil.com" by browsers
  try { const p = new URL(u); return p.protocol === "https:" || p.protocol === "http:"; } catch { return false; }
}
/** Same-site uploaded media only: /media/<key>[/...] with plain filename characters (no query, no dot-segments). */
export function isMediaPath(u: string): boolean {
  return /^\/media\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/.test(u) && !u.split("/").some((s) => s === "." || s === "..");
}
const safeUrl = z.string().max(2000).refine(isSafeUrl, "Use an https:// URL or a path starting with /");
const mediaUrl = z.string().max(2000).refine(isMediaPath, "Use a file from the media library (a /media/... path)");

// ───────────── inline formatting ─────────────
export type InlineNode =
  | { t: "text"; v: string }
  | { t: "bold" | "italic"; c: InlineNode[] }
  | { t: "link"; href: string; c: InlineNode[] };

const RULES: { re: RegExp; make: (m: RegExpExecArray) => InlineNode }[] = [
  { re: /\[([^\]\n]+)\]\(([^)\s]+)\)/, make: (m) => (isSafeUrl(m[2]) ? { t: "link", href: m[2], c: parseInline(m[1]) } : { t: "text", v: m[1] }) },
  { re: /\*\*([^*\n](?:[^\n]*?[^*\n])?)\*\*/, make: (m) => ({ t: "bold", c: parseInline(m[1]) }) },
  { re: /\*([^*\n]+)\*/, make: (m) => ({ t: "italic", c: parseInline(m[1]) }) },
];

/** Parses **bold**, *italic*, [text](url) into a tree. Everything else is literal text; nothing is ever treated as HTML. */
export function parseInline(src: string, depth = 0): InlineNode[] {
  if (depth > 5 || !src) return src ? [{ t: "text", v: src }] : [];
  const out: InlineNode[] = [];
  let rest = src;
  while (rest) {
    let best: { m: RegExpExecArray; rule: (typeof RULES)[number] } | null = null;
    for (const rule of RULES) {
      const m = rule.re.exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { m, rule };
    }
    if (!best) { out.push({ t: "text", v: rest }); break; }
    if (best.m.index > 0) out.push({ t: "text", v: rest.slice(0, best.m.index) });
    out.push(best.rule.make(best.m));
    rest = rest.slice(best.m.index + best.m[0].length);
  }
  return out;
}

/** Plain text with markers removed (for word counts / summaries). */
export const stripInline = (s: string): string => parseInline(s).map(function f(n: InlineNode): string { return n.t === "text" ? n.v : n.c.map(f).join(""); }).join("");

function linksAreSafe(s: string): boolean {
  for (const m of s.matchAll(/\[[^\]\n]*\]\(([^)\s]*)\)/g)) if (!isSafeUrl(m[1])) return false;
  return true;
}

// ───────────── schema ─────────────
const text = z.string().max(MAX_TEXT).refine(linksAreSafe, "Unsafe link target");
const l10n = z.object({ ml: text, en: text }).strict();
const shortL10n = z.object({ ml: z.string().max(500), en: z.string().max(500) }).strict();
const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120);
export const QURAN_REF = /^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/;
const quranRef = z.string().refine((r) => {
  const m = QURAN_REF.exec(r);
  if (!m) return false;
  const [s, a, b] = [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined];
  return s >= 1 && s <= 114 && a >= 1 && (b === undefined || b >= a);
}, "Reference must look like 2:255 (surah:ayah) or 2:255-257");
const image = z.object({ mediaId: z.string().max(60).optional(), url: mediaUrl, alt: shortL10n, caption: shortL10n, credit: z.string().max(300).optional() }).strict();
const media = (type: "audio" | "video") =>
  z.object({ id, type: z.literal(type), source: z.enum(["media", "youtube"]), mediaId: z.string().max(60).optional(), url: safeUrl, caption: shortL10n }).strict()
    .refine((b) => b.source !== "youtube" || (type === "video" && youtubeId(b.url) !== null), { message: type === "video" ? "Use a youtube.com, youtu.be or youtube-nocookie.com link" : "Audio must come from the media library", path: ["url"] })
    .refine((b) => b.source !== "media" || isMediaPath(b.url), { message: "Use a file from the media library (a /media/... path)", path: ["url"] });

const BLOCK_SCHEMAS: Record<string, z.ZodType> = {
  heading: z.object({ id, type: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), text: l10n }).strict(),
  paragraph: z.object({ id, type: z.literal("paragraph"), text: l10n }).strict(),
  list: z.object({ id, type: z.literal("list"), ordered: z.boolean(), items: z.array(l10n).max(100) }).strict(),
  quote: z.object({ id, type: z.literal("quote"), text: l10n, cite: z.string().max(300).optional() }).strict(),
  quran: z.object({ id, type: z.literal("quran"), arabic: z.string().max(5000), translation: l10n, ref: quranRef }).strict(),
  hadith: z.object({ id, type: z.literal("hadith"), arabic: z.string().max(5000).optional(), translation: l10n, ref: z.string().max(200) }).strict(),
  image: z.object({ id, type: z.literal("image") }).extend(image.shape).strict(),
  gallery: z.object({ id, type: z.literal("gallery"), images: z.array(image).max(30) }).strict(),
  audio: media("audio"),
  video: media("video"),
  table: z.object({ id, type: z.literal("table"), header: z.boolean(), rows: z.array(z.array(shortL10n).min(1).max(10)).min(1).max(50) }).strict()
    .refine((t) => t.rows.every((r) => r.length === t.rows[0].length), { message: "All table rows need the same number of columns", path: ["rows"] }),
  map: z.object({ id, type: z.literal("map"), slug, label: shortL10n.optional() }).strict(),
  timeline: z.object({ id, type: z.literal("timeline"), eraSlug: slug, label: shortL10n.optional() }).strict(),
  reference: z.object({ id, type: z.literal("reference"), referenceId: z.string().min(1).max(60), label: z.string().max(500).optional() }).strict(),
  entity: z.object({ id, type: z.literal("entity"), kind: z.enum(["person", "event", "place"]), slug }).strict(),
};

/** Validates one block by its type so error messages point at the real problem (not a generic union failure). */
export const BlockSchema = z.unknown().superRefine((v, ctx) => {
  const t = v && typeof v === "object" ? (v as { type?: unknown }).type : undefined;
  const sc = typeof t === "string" && Object.hasOwn(BLOCK_SCHEMAS, t) ? BLOCK_SCHEMAS[t] : undefined;
  if (!sc) { ctx.addIssue({ code: "custom", message: "Unknown block type" }); return; }
  const r = sc.safeParse(v);
  if (!r.success) for (const i of r.error.issues) ctx.addIssue({ code: "custom", message: i.message, path: i.path as (string | number)[] });
});

export const BodySchema = z.array(BlockSchema).max(MAX_BLOCKS).superRefine((blocks, ctx) => {
  const seen = new Set<string>();
  (blocks as { id: string }[]).forEach((b, i) => {
    if (seen.has(b.id)) ctx.addIssue({ code: "custom", message: `Duplicate block id "${b.id}"`, path: [i, "id"] });
    seen.add(b.id);
  });
  if (JSON.stringify(blocks).length > MAX_BODY_BYTES) ctx.addIssue({ code: "custom", message: "Article body is too large" });
});

export type ParsedBody = z.infer<typeof BodySchema>;
export function parseBody(input: unknown): { ok: true; body: Block[] } | { ok: false; error: string } {
  const r = BodySchema.safeParse(input);
  if (r.success) return { ok: true, body: r.data as Block[] };
  const i = r.error.issues[0];
  const where = i.path.length ? ` (block ${typeof i.path[0] === "number" ? i.path[0] + 1 : String(i.path[0])}: ${i.path.slice(1).map(String).join(".") || "block"})` : "";
  return { ok: false, error: `${i.message}${where}` };
}

// ───────────── block factories (editor "add block") ─────────────
export const emptyL10n = (): L10n => ({ ml: "", en: "" });
export const newBlockId = () => `b${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
export const BLOCK_TYPES = ["heading", "paragraph", "list", "quote", "quran", "hadith", "image", "gallery", "audio", "video", "table", "map", "timeline", "reference", "entity"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export function makeBlock(type: BlockType): Block {
  const id = newBlockId();
  switch (type) {
    case "heading": return { id, type, level: 2, text: emptyL10n() };
    case "paragraph": return { id, type, text: emptyL10n() };
    case "list": return { id, type, ordered: false, items: [emptyL10n()] };
    case "quote": return { id, type, text: emptyL10n() };
    case "quran": return { id, type, arabic: "", translation: emptyL10n(), ref: "" };
    case "hadith": return { id, type, translation: emptyL10n(), ref: "" };
    case "image": return { id, type, url: "", alt: emptyL10n(), caption: emptyL10n() };
    case "gallery": return { id, type, images: [] };
    case "audio": case "video": return { id, type, source: "media", url: "", caption: emptyL10n() };
    case "table": return { id, type, header: true, rows: [[emptyL10n(), emptyL10n()], [emptyL10n(), emptyL10n()]] };
    case "map": return { id, type, slug: "" };
    case "timeline": return { id, type, eraSlug: "" };
    case "reference": return { id, type, referenceId: "" };
    case "entity": return { id, type, kind: "person", slug: "" };
  }
}

/** Deep copy with a fresh id (duplicate block). */
export const duplicateBlock = (b: Block): Block => ({ ...(JSON.parse(JSON.stringify(b)) as Block), id: newBlockId() });

// ───────────── translator rule (FR-86) ─────────────
const isL10n = (v: unknown): v is L10n => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const k = Object.keys(v);
  return k.length === 2 && k.includes("ml") && k.includes("en") && typeof (v as L10n).ml === "string" && typeof (v as L10n).en === "string";
};

export class StructuralChange extends Error {}

function mergeEn(stored: unknown, sub: unknown): unknown {
  if (isL10n(stored)) {
    if (!isL10n(sub)) throw new StructuralChange("A text field was changed or removed");
    return { ml: stored.ml, en: sub.en };
  }
  if (Array.isArray(stored)) {
    if (!Array.isArray(sub) || sub.length !== stored.length) throw new StructuralChange("Blocks, list items, rows or images were added or removed");
    return stored.map((s, i) => mergeEn(s, sub[i]));
  }
  if (stored && typeof stored === "object") {
    if (!sub || typeof sub !== "object" || Array.isArray(sub)) throw new StructuralChange("A block was changed");
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(stored)) {
      if (k === "id" || k === "type") {
        if ((sub as Record<string, unknown>)[k] !== v) throw new StructuralChange("Block order, ids or types were changed");
        out[k] = v;
      } else out[k] = mergeEn(v, (sub as Record<string, unknown>)[k]);
    }
    return out;
  }
  return stored; // non-text leaves (Arabic, refs, urls, ids…) always keep the stored value
}

/**
 * A translator may only change the `.en` leaves of existing blocks. Returns the stored body with the submitted English
 * merged in, or an error when blocks were added, removed, reordered or retyped.
 */
export function mergeTranslatorBody(stored: unknown, submitted: unknown): { ok: true; body: Block[] } | { ok: false; error: string } {
  try {
    const merged = mergeEn(Array.isArray(stored) ? stored : [], submitted);
    return parseBody(merged);
  } catch (e) {
    if (e instanceof StructuralChange) return { ok: false, error: `Translators can only edit English text. ${e.message}.` };
    throw e;
  }
}

// ───────────── diff + reading time ─────────────
export type BodyDiff = { added: number; removed: number; changed: number };
export function diffBodies(a: unknown, b: unknown): BodyDiff {
  const list = (x: unknown): { id: string }[] => (Array.isArray(x) ? (x as { id: string }[]).filter((v) => v && typeof v.id === "string") : []);
  const A = new Map(list(a).map((x) => [x.id, JSON.stringify(x)]));
  const B = new Map(list(b).map((x) => [x.id, JSON.stringify(x)]));
  let added = 0, removed = 0, changed = 0;
  for (const [k, v] of B) { if (!A.has(k)) added++; else if (A.get(k) !== v) changed++; }
  for (const k of A.keys()) if (!B.has(k)) removed++;
  return { added, removed, changed };
}

function collectStrings(v: unknown, lang: "ml" | "en", out: string[]) {
  if (isL10n(v)) { out.push(v[lang]); return; }
  if (Array.isArray(v)) v.forEach((x) => collectStrings(x, lang, out));
  else if (v && typeof v === "object") Object.values(v).forEach((x) => collectStrings(x, lang, out));
}

/** Estimated reading minutes (200 wpm over the language with more text), minimum 1. */
export function estimateMinutes(body: unknown): number {
  const words = (lang: "ml" | "en") => {
    const s: string[] = [];
    collectStrings(body, lang, s);
    return s.map(stripInline).join(" ").split(/\s+/).filter(Boolean).length;
  };
  return Math.max(1, Math.ceil(Math.max(words("ml"), words("en")) / 200));
}
