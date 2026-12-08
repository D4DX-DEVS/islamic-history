import Link from "next/link";
import { CalendarDays, BookOpen, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { DemoBadge } from "@/components/content/demo-badge";
import { HIJRI_MONTHS, type HijriDate } from "@/lib/hijri";
import { tr, type Article, type HistEvent } from "@/lib/content/types";
import type { Locale } from "@/i18n/messages";
import type { BrowseStrings } from "@/i18n/strings-browse";
import { getLS } from "@/i18n/strings-library";
import { IconTile } from "./home-lists";

// Panel shell: same padding and heading row (icon tile + title) on every home panel; actions sit at the bottom so
// panels side by side line up.
const panel = "flex h-full flex-col gap-2 p-5 sm:p-6";
const PanelTitle = ({ icon, children }: { icon: LucideIcon; children: React.ReactNode }) => (
  <h2 className="mb-1 flex items-center gap-3 font-head text-xl">
    <IconTile icon={icon} />
    {children}
  </h2>
);

const cta = "inline-flex min-h-11 items-center rounded-xl border-2 border-brown px-4 font-bold text-brown hover:bg-cream-200 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";

// FR-07 Continue Reading. Signed-in users see the last unfinished article; guests keep the honest empty state.
export function ContinueReadingCard({ s, locale, signedIn = false, item = null }: { s: BrowseStrings; locale: Locale; signedIn?: boolean; item?: { slug: string; title: string; percent: number } | null }) {
  const t = getLS(locale);
  return (
    <Card className={panel}>
      <PanelTitle icon={BookOpen}>{s.continueReading}</PanelTitle>
      {item ? (
        <>
          <b>{item.title}</b>
          <div role="progressbar" aria-label={t.continueProgress(item.percent)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.percent} className="h-2 overflow-hidden rounded-full bg-cream-300"><div className="h-full bg-amber" style={{ width: `${item.percent}%` }} /></div>
          <p className="text-sm text-brown-600">{t.continueProgress(item.percent)}</p>
          <div className="mt-auto pt-2"><Link href={`/articles/${item.slug}?resume=1`} className={cta}>{t.continueResume}</Link></div>
        </>
      ) : (
        <>
          <b>{signedIn ? t.continueNone : t.continueGuest}</b>
          <p className="text-sm text-brown-600">{signedIn ? t.continueNoneHint : t.continueGuestHint}</p>
          <div className="mt-auto pt-2"><Link href="/articles" className={cta}>{t.startReading}</Link></div>
        </>
      )}
    </Card>
  );
}

export function OnThisDayCard({ s, locale, hijri, events }: { s: BrowseStrings; locale: Locale; hijri: HijriDate; events: HistEvent[] }) {
  return (
    <Card className={panel}>
      <PanelTitle icon={CalendarDays}>{s.onThisDay}</PanelTitle>
      <p className="text-sm text-brown-600">{s.hijriToday}: {hijri.day} {HIJRI_MONTHS[locale][hijri.month - 1]} {hijri.year}</p>
      {events.length === 0 ? (
        <>
          <p>{s.onThisDayEmpty}</p>
          <div className="mt-auto pt-2"><Link href="/calendar" className={cta}>{s.openCalendar}</Link></div>
        </>
      ) : (
        <ul className="list-none space-y-2 p-0">
          {events.map((e) => (
            <li key={e.slug}>
              <Link href={`/events/${e.slug}`} className="block min-h-11 py-1 font-semibold underline-offset-4 hover:underline">{tr(e.name, locale)}</Link>
              <span className="text-sm text-brown-600">{tr(e.description, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function FeaturedArticle({ a, s, locale, heading, icon }: { a: Article | null; s: BrowseStrings; locale: Locale; heading: string; icon: LucideIcon }) {
  return (
    <Card className={panel}>
      <PanelTitle icon={icon}>{heading}</PanelTitle>
      {a ? (
        <>
          <Link href={`/articles/${a.slug}`} className="flex flex-wrap items-center gap-2 font-head text-2xl font-bold hover:underline">
            {tr(a.title, locale)} {a.demo && <DemoBadge />}
          </Link>
          <p className="text-sm text-brown-600">{a.readingMinutes} {s.minRead}</p>
          <p>{tr(a.summary, locale)}</p>
          <div className="mt-auto pt-2"><Link href={`/articles/${a.slug}`} className={cta}>{s.readMore}</Link></div>
        </>
      ) : (
        <p>{s.dailyStoryEmpty}</p>
      )}
    </Card>
  );
}
