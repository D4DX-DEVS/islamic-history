// Reader preferences (FR-71/72): theme, font size, line spacing, Malayalam font. Persisted in localStorage, always guarded.
export type ReaderTheme = "light" | "sepia" | "dark";
export type MlFont = "serif" | "anek";
export type ReaderSettings = { theme: ReaderTheme; fontStep: number; lineStep: number; mlFont: MlFont };

export const FONT_SIZES = [16, 18, 20, 22, 26] as const; // px, 5 steps
export const LINE_HEIGHTS = [1.7, 1.95, 2.25] as const; // 3 steps
export const STORAGE_KEY = "reader-settings-v1";
export const DEFAULT_SETTINGS: ReaderSettings = { theme: "light", fontStep: 1, lineStep: 1, mlFont: "serif" };

const clampInt = (v: unknown, min: number, max: number, fb: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fb;

/** Turns any untrusted value (parsed JSON) into valid settings. */
export function sanitizeSettings(raw: unknown): ReaderSettings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    theme: o.theme === "sepia" || o.theme === "dark" || o.theme === "light" ? o.theme : DEFAULT_SETTINGS.theme,
    fontStep: clampInt(o.fontStep, 0, FONT_SIZES.length - 1, DEFAULT_SETTINGS.fontStep),
    lineStep: clampInt(o.lineStep, 0, LINE_HEIGHTS.length - 1, DEFAULT_SETTINGS.lineStep),
    mlFont: o.mlFont === "anek" || o.mlFont === "serif" ? o.mlFont : DEFAULT_SETTINGS.mlFont,
  };
}

const SITE_THEME = "data-site-theme"; // on the site header; see globals.css
const SITE_READER = "data-reader";

/** The theme of the whole site, as the header has it (light where there is no header, e.g. in the CMS). */
export function siteTheme(): ReaderTheme {
  const t = typeof document !== "undefined" ? document.querySelector(`[${SITE_THEME}]`)?.getAttribute(SITE_THEME) : null;
  return t === "sepia" || t === "dark" ? t : "light";
}

/** Recolours the whole site at once. The caller saves the choice; the server sends it with every later page. */
export function applySiteTheme(theme: ReaderTheme): void {
  document.querySelector(`[${SITE_THEME}]`)?.setAttribute(SITE_THEME, theme);
}

/** What the reader starts from: the signed-in user's settings, as the header has them. */
export function siteReaderSettings(): ReaderSettings {
  let account: unknown = null;
  try {
    account = JSON.parse(document.querySelector(`[${SITE_READER}]`)?.getAttribute(SITE_READER) ?? "null");
  } catch {
    /* no document (server) or no header (CMS preview): the defaults */
  }
  return { ...sanitizeSettings(account), theme: siteTheme() };
}

/** Forgets the text size chosen in a book on this device, so reading follows the account settings again. */
export function clearReaderSettings(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage blocked: nothing is stored */
  }
}

/** The account settings, with the text size last chosen in the book bar (A− / A+) on this device. Nothing else is read:
 *  older visits may have stored a theme, spacing or font from the article panel, which no longer exists to change them back. */
export function loadSettings(): ReaderSettings {
  const fallback = siteReaderSettings();
  try {
    const s = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    return s ? sanitizeSettings({ ...fallback, fontStep: JSON.parse(s).fontStep ?? fallback.fontStep }) : fallback;
  } catch {
    return fallback;
  }
}

export const changedFrom = (base: ReaderSettings, s: ReaderSettings): Partial<ReaderSettings> =>
  Object.fromEntries(Object.entries(s).filter(([k, v]) => v !== base[k as keyof ReaderSettings]));

/** Stores only what differs from the account settings, so everything else keeps following them. */
export function saveSettings(s: ReaderSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(changedFrom(siteReaderSettings(), s)));
  } catch {
    /* storage blocked: settings just won't persist */
  }
}

export const fontFamilyFor = (f: MlFont) =>
  f === "anek" ? "var(--font-head), 'Anek Malayalam', sans-serif" : "var(--font-body), 'Noto Serif Malayalam', serif";
