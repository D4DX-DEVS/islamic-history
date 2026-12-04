import { db } from "@/lib/db";
import { HIJRI_MONTHS, toHijri, type HijriDate } from "@/lib/hijri";
import type { PushPayload } from "./payload";
import { istDateKey, istDayNumber } from "./time";

export type Loc = "ml" | "en";
const T = {
  ml: { daily: "ഇന്നത്തെ ചരിത്രകഥ", otd: "ചരിത്രത്തിൽ ഇന്ന്", otdMore: (n: number) => `മറ്റ് ${n} സംഭവങ്ങൾകൂടി`, remind: "പഠനം തുടരാം", remindBody: (t: string) => `"${t}" പൂർത്തിയാക്കാൻ ബാക്കിയുണ്ട്. ഇന്ന് കുറച്ച് മുന്നോട്ട് പോകാം.` },
  en: { daily: "Today's story", otd: "On this day", otdMore: (n: number) => `${n} more events too`, remind: "Continue your learning path", remindBody: (t: string) => `"${t}" is waiting for you. Pick up where you left off.` },
} as const;

/** Deterministic daily rotation: sorted candidate keys, index = IST day number mod count. */
export function pickDaily<T extends { slug: string }>(items: T[], now: Date): T | null {
  if (!items.length) return null;
  const sorted = [...items].sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  return sorted[istDayNumber(now) % sorted.length];
}

/** Today's Hijri month/day (IST) with the admin day adjustment applied. */
export const hijriToday = (now: Date, adjust: number): HijriDate => toHijri(now, adjust);

type Tr = { lang: string; title: string; summary: string | null };
const pickTr = (trs: Tr[], l: Loc) => trs.find((t) => t.lang === l) ?? trs.find((t) => t.lang === (l === "ml" ? "en" : "ml")) ?? trs[0];

export async function buildDailyStory(locale: Loc, now: Date): Promise<PushPayload | null> {
  const sel = { slug: true, translations: { select: { lang: true, title: true, summary: true } } } as const;
  let cands = await db.article.findMany({ where: { status: "PUBLISHED", dailyStory: true }, select: sel });
  let art = pickDaily(cands, now);
  if (!art) {
    cands = await db.article.findMany({ where: { status: "PUBLISHED", featuredOn: { not: null } }, orderBy: { featuredOn: "desc" }, take: 1, select: sel });
    art = cands[0] ?? null;
  }
  if (!art) return null;
  const tr = pickTr(art.translations, locale);
  if (!tr) return null;
  return { title: tr.title, body: tr.summary || T[locale].daily, url: `/articles/${art.slug}`, tag: `daily-${istDateKey(now)}` };
}

export async function buildOnThisDay(locale: Loc, now: Date, adjust: number): Promise<PushPayload | null> {
  const h = hijriToday(now, adjust);
  const events = await db.event.findMany({ where: { published: true, hijriMonth: h.month, hijriDay: h.day }, orderBy: [{ yearHijri: "asc" }, { slug: "asc" }], select: { slug: true, nameMl: true, nameEn: true, yearHijri: true } });
  if (!events.length) return null;
  const e = events[0];
  const name = locale === "ml" ? e.nameMl || e.nameEn : e.nameEn || e.nameMl;
  const when = `${h.day} ${HIJRI_MONTHS[locale][h.month - 1]}${e.yearHijri ? ` ${e.yearHijri}` : ""}`;
  const more = events.length > 1 ? ` · ${T[locale].otdMore(events.length - 1)}` : "";
  return { title: `${T[locale].otd}: ${when}`, body: `${name}${more}`, url: events.length > 1 ? "/on-this-day" : `/events/${e.slug}`, tag: `otd-${istDateKey(now)}` };
}

export const buildReminder = (locale: Loc, path: { slug: string; title: string }, now: Date): PushPayload => ({
  title: T[locale].remind, body: T[locale].remindBody(path.title), url: `/paths/${path.slug}`, tag: `reminder-${istDateKey(now)}`,
});
