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

export function loadSettings(): ReaderSettings {
  try {
    const s = typeof window !== "undefined" ? window.localStorage.getItem(STORAGE_KEY) : null;
    return s ? sanitizeSettings(JSON.parse(s)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: ReaderSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: settings just won't persist */
  }
}

export const fontFamilyFor = (f: MlFont) =>
  f === "anek" ? "var(--font-head), 'Anek Malayalam', sans-serif" : "var(--font-body), 'Noto Serif Malayalam', serif";
