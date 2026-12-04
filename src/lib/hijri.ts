// Hijri date helpers using the browser/Node ICU "islamic-umalqura" calendar (FR-60/61). `adjust` = admin/user ±1–2 day setting (FR-62).
export type HijriDate = { year: number; month: number; day: number };
const fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { year: "numeric", month: "numeric", day: "numeric", timeZone: "Asia/Kolkata" });

export function toHijri(d: Date = new Date(), adjust = 0): HijriDate {
  const t = new Date(d.getTime() + adjust * 86_400_000);
  const parts = Object.fromEntries(fmt.formatToParts(t).map((p) => [p.type, p.value]));
  return { year: parseInt(parts.year, 10), month: parseInt(parts.month, 10), day: parseInt(parts.day, 10) };
}

export const HIJRI_MONTHS = {
  ml: ["മുഹർറം", "സഫർ", "റബീഉൽ അവ്വൽ", "റബീഉൽ ആഖിർ", "ജുമാദുൽ ഊല", "ജുമാദുൽ ആഖിർ", "റജബ്", "ശഅ്ബാൻ", "റമദാൻ", "ശവ്വാൽ", "ദുൽഖഅ്ദ", "ദുൽഹിജ്ജ"],
  en: ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Sha'ban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah"],
} as const;
