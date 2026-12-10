import Link from "next/link";
import { CalendarDays, BookOpen, type LucideIcon } from "lucide-react";
import { DemoBadge } from "@/components/content/demo-badge";
import { HIJRI_MONTHS, type HijriDate } from "@/lib/hijri";
import { tr, type Article, type HistEvent } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { getLS } from "@/i18n/strings-library";
import { FlipCard } from "./flip-card";

// Home "today" panels are two-sided: the front shows the panel name and its one main heading; the back (shown on
// hover, focus or tap) carries the details and the same actions as before.

// Front face: large icon tile, small panel label, then the main heading.
function Front({ icon: Icon, label, title, meta }: { icon: LucideIcon; label: string; title: React.ReactNode; meta?: React.ReactNode }) {
  return (
    <>
      <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-amber/15 text-brown-500 transition-transform duration-500 group-hover:scale-105">
        <Icon size={26} strokeWidth={1.7} />
      </span>
      <p className="font-ui text-xs font-semibold uppercase tracking-wider text-brown-500">{label}</p>
      <h2 className="flex max-w-md flex-wrap items-center justify-center gap-2 font-head text-xl font-bold leading-snug">{title}</h2>
      {meta && <p className="text-sm text-brown-600">{meta}</p>}
    </>
  );
}

// Back face heading row: small icon tile + panel label, light on the brown face.
const BackTitle = ({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) => (
  <p className="mb-1 flex items-center gap-3 font-head text-lg text-cream-100">
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream-50/15 text-amber-soft"><Icon size={18} strokeWidth={1.9} /></span>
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
      front={<Front icon={BookOpen} label={s.continueReading} title={item ? item.title : signedIn ? t.continueNone : t.continueGuest} meta={item ? t.continueProgress(item.percent) : undefined} />}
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
      front={<Front icon={CalendarDays} label={s.onThisDay} title={date} meta={s.hijriToday} />}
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

export function FeaturedArticle({ a, s, locale, heading, icon }: { a: Article | null; s: BrowseStrings; locale: Locale; heading: string; icon: LucideIcon }) {
  return (
    <FlipCard
      front={<Front icon={icon} label={heading} title={a ? <>{tr(a.title, locale)} {a.demo && <DemoBadge />}</> : s.dailyStoryEmpty} meta={a ? `${a.readingMinutes} ${s.minRead}` : undefined} />}
      back={
        <>
          <BackTitle icon={icon}>{heading}</BackTitle>
          {a ? (
            <>
              <Link href={`/articles/${a.slug}`} className="flex flex-wrap items-center gap-2 font-head text-lg font-bold text-cream-50 hover:underline">
                {tr(a.title, locale)} {a.demo && <DemoBadge />}
              </Link>
              <p className={muted}>{a.readingMinutes} {s.minRead}</p>
              <p className="line-clamp-4 text-sm leading-relaxed">{tr(a.summary, locale)}</p>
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
