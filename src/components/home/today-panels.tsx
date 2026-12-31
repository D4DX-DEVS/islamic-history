import Link from "next/link";
import { CalendarDays, BookOpen, type LucideIcon } from "lucide-react";
import { DemoBadge } from "@/components/content/demo-badge";
import { HIJRI_MONTHS, type HijriDate } from "@/lib/hijri";
import { tr, type Article, type HistEvent } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { messages } from "@/i18n/messages";
import { getLS } from "@/i18n/strings-library";
import { FeatureArt, type FeatureArtName } from "./art";
import { FlipCard } from "./flip-card";

// Home "today" panels are two-sided: the front shows the panel name and its one main heading; the back (shown on
// hover, focus or tap) carries the details and the same actions as before.

// Front face: outline icon, small panel label and the main heading on the left; a picture on the right.
function Front({ icon: Icon, label, title, meta, art }: { icon: LucideIcon; label: string; title: React.ReactNode; meta?: React.ReactNode; art: FeatureArtName }) {
  return (
    <div className="flex h-full items-center gap-2 py-4 pe-3 ps-5 max-sm:flex-col-reverse max-sm:justify-end max-sm:gap-1 max-sm:p-2 sm:ps-7">
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1 max-sm:w-full max-sm:flex-none max-sm:gap-0">
        <Icon aria-hidden size={32} strokeWidth={1.5} className="text-[color:var(--icon-amber)] max-sm:hidden" />
        <p className="text-[13px] font-semibold text-brown-500 max-sm:w-full max-sm:truncate max-sm:text-[11px]">{label}</p>
        <h2 className="flex flex-wrap items-center gap-2 font-head text-lg font-bold leading-snug max-sm:line-clamp-2 max-sm:w-full max-sm:text-[12.5px] sm:text-[19px]">{title}</h2>
        {meta && <p className="text-sm text-brown-600 max-sm:w-full max-sm:truncate max-sm:text-[11px]">{meta}</p>}
      </div>
      <FeatureArt name={art} className="w-[36%] max-w-[190px] shrink-0 self-center max-sm:h-[44px] max-sm:w-full" />
    </div>
  );
}

// Back face heading row: small icon tile + panel label, light on the brown face.
const BackTitle = ({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) => (
  <p className="flex items-center gap-2 font-head text-sm text-cream-100">
    <Icon aria-hidden size={18} strokeWidth={1.9} className="shrink-0 text-amber-soft" />
    {children}
  </p>
);

const cta = "inline-flex min-h-11 items-center rounded-xl border-2 border-cream-100 px-4 font-bold text-cream-50 transition-colors hover:bg-cream-50 hover:text-brown focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";
const muted = "text-sm text-cream-200/85";

// FR-07 Continue Reading. Signed-in users see the last unfinished article; guests keep the honest empty state.
export function ContinueReadingCard({ s, locale, signedIn = false, item = null }: { s: BrowseStrings; locale: Locale; signedIn?: boolean; item?: { slug: string; title: string; percent: number } | null }) {
  const t = getLS(locale);
  return (
    <FlipCard
      label={s.continueReading}
      closeLabel={messages[locale].common.close}
      front={<Front art="quran" icon={BookOpen} label={s.continueReading} title={item ? item.title : signedIn ? t.continueNone : t.continueGuest} meta={item ? t.continueProgress(item.percent) : undefined} />}
      back={
        <>
          <BackTitle icon={BookOpen}>{s.continueReading}</BackTitle>
          {item ? (
            <>
              <b className="font-head text-lg">{item.title}</b>
              <div role="progressbar" aria-label={t.continueProgress(item.percent)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.percent} className="h-2 overflow-hidden rounded-full bg-cream-50/20"><div className="h-full bg-amber" style={{ width: `${item.percent}%` }} /></div>
              <p className={muted}>{t.continueProgress(item.percent)}</p>
              <div className="mt-auto pt-2"><Link href={`/articles/${item.slug}?resume=1`} className={cta}>{t.continueResume}</Link></div>
            </>
          ) : (
            <>
              <b className="font-head text-lg">{signedIn ? t.continueNone : t.continueGuest}</b>
              <p className={muted}>{signedIn ? t.continueNoneHint : t.continueGuestHint}</p>
              <div className="mt-auto pt-2"><Link href="/articles" className={cta}>{t.startReading}</Link></div>
            </>
          )}
        </>
      }
    />
  );
}

export function OnThisDayCard({ s, locale, hijri, events }: { s: BrowseStrings; locale: Locale; hijri: HijriDate; events: HistEvent[] }) {
  const date = `${hijri.day} ${HIJRI_MONTHS[locale][hijri.month - 1]} ${hijri.year}`;
  return (
    <FlipCard
      label={s.onThisDay}
      closeLabel={messages[locale].common.close}
      front={<Front art="calendar" icon={CalendarDays} label={s.onThisDay} title={date} meta={s.hijriToday} />}
      back={
        <>
          <BackTitle icon={CalendarDays}>{s.onThisDay}</BackTitle>
          <p className={muted}>{s.hijriToday}: {date}</p>
          {events.length === 0 ? (
            <>
              <p>{s.onThisDayEmpty}</p>
              <div className="mt-auto pt-2"><Link href="/calendar" className={cta}>{s.openCalendar}</Link></div>
            </>
          ) : (
            <ul className="list-none space-y-2 p-0">
              {events.map((e) => (
                <li key={e.slug}>
                  <Link href={`/events/${e.slug}`} className="block min-h-11 py-1 font-semibold text-cream-50 underline-offset-4 hover:underline">{tr(e.name, locale)}</Link>
                  <span className={muted}>{tr(e.description, locale)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      }
    />
  );
}

export function FeaturedArticle({ a, s, locale, heading, icon, art }: { a: Article | null; s: BrowseStrings; locale: Locale; heading: string; icon: LucideIcon; art: FeatureArtName }) {
  return (
    <FlipCard
      label={heading}
      closeLabel={messages[locale].common.close}
      front={<Front art={art} icon={icon} label={heading} title={a ? <>{tr(a.title, locale)} {a.demo && <DemoBadge />}</> : s.dailyStoryEmpty} meta={a ? `${a.readingMinutes} ${s.minRead}` : undefined} />}
      back={
        <>
          <BackTitle icon={icon}>{heading}</BackTitle>
          {a ? (
            <>
              <Link href={`/articles/${a.slug}`} className="flex flex-wrap items-center gap-2 font-head text-lg font-bold text-cream-50 hover:underline">
                {tr(a.title, locale)} {a.demo && <DemoBadge />}
              </Link>
              <p className={muted}>{a.readingMinutes} {s.minRead}</p>
              <p className="line-clamp-2 text-sm leading-relaxed">{tr(a.summary, locale)}</p>
              <div className="mt-auto pt-2"><Link href={`/articles/${a.slug}`} className={cta}>{s.readMore}</Link></div>
            </>
          ) : (
            <p>{s.dailyStoryEmpty}</p>
          )}
        </>
      }
    />
  );
}
