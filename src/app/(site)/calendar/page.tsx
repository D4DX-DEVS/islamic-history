import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/page-hero";
import { Card } from "@/components/ui/card";
import { Chip, LinkChips } from "@/components/entities/bits";
import { buildMonth, clampAdj } from "@/components/calendar/month";
import { getEventsInHijriMonth } from "@/lib/content/repo";
import { getAppSettings } from "@/lib/content/settings";
import { tr } from "@/lib/content/types";
import { HIJRI_MONTHS, toHijri } from "@/lib/hijri";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "ഹിജ്റ കലണ്ടർ", description: "ചരിത്ര സംഭവങ്ങളോടു കൂടിയ ഹിജ്റ മാസ കലണ്ടർ." };

type SP = { m?: string; adj?: string; day?: string };
const int = (v: string | undefined, d = 0) => { const n = parseInt(v ?? "", 10); return Number.isFinite(n) ? n : d; };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { locale } = await getMessages();
  const s = S[locale];
  const sp = await searchParams;
  const offset = Math.max(-1200, Math.min(1200, int(sp.m)));
  const defAdj = clampAdj((await getAppSettings()).hijriAdjustDays);
  const adj = sp.adj === undefined ? defAdj : clampAdj(int(sp.adj));
  const now = new Date();
  const month = buildMonth(now, offset, adj);
  const todayH = toHijri(now, adj);
  const isCurrent = todayH.year === month.year && todayH.month === month.month;
  const selected = int(sp.day, 0);

  // One query for the whole month, then split by day (was one query per day).
  const monthEvents = await getEventsInHijriMonth(month.month);
  const eventsByDay = month.cells.map((c) => monthEvents.filter((e) => e.hijriDay === c.hijriDay));
  const selectedEvents = selected >= 1 && selected <= month.cells.length ? eventsByDay[selected - 1] : null;

  const href = (o: { m?: number; adj?: number; day?: number }) => {
    const q = new URLSearchParams();
    const m = o.m ?? offset; const a = o.adj ?? adj;
    if (m) q.set("m", String(m));
    if (a !== defAdj || sp.adj !== undefined) q.set("adj", String(a));
    if (o.day) q.set("day", String(o.day));
    const qs = q.toString();
    return `/calendar${qs ? `?${qs}` : ""}`;
  };
  const monthName = HIJRI_MONTHS[locale][month.month - 1];
  const greg = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
  const first = month.cells[0].gregorian; const last = month.cells[month.cells.length - 1].gregorian;
  const focus = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber";

  return (
    <>
      <PageHero title={s.cal.title} subtitle={s.cal.sub} />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Chip href={href({ m: offset - 1, day: 0 })}>← {s.cal.prev}</Chip>
        <div className="text-center">
          <h2 className="font-head text-[color:var(--heading)] text-2xl" aria-live="polite">{monthName} {month.year} {S[locale].ah}</h2>
          <p className="text-sm text-brown-600">{greg.format(first)} – {greg.format(last)}</p>
        </div>
        <Chip href={href({ m: offset + 1, day: 0 })}>{s.cal.next} →</Chip>
      </div>
      {!isCurrent && <div className="mt-2 text-center"><Chip href={href({ m: 0, day: 0 })}>{s.cal.today}</Chip></div>}

      <Card className="mt-4 p-3 sm:p-5">
        <div role="grid" aria-label={`${monthName} ${month.year}`}>
          <div role="row" className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-brown-500 sm:gap-2">
            {s.cal.days.map((d) => <div role="columnheader" key={d} className="py-1">{d}</div>)}
          </div>
          <div role="row" className="mt-1 grid grid-cols-7 gap-1 sm:gap-2">
            {Array.from({ length: month.startWeekday }, (_, i) => <div key={`b${i}`} role="gridcell" aria-hidden />)}
            {month.cells.map((c, i) => {
              const has = eventsByDay[i].length > 0;
              const isToday = isCurrent && c.hijriDay === todayH.day;
              const isSel = selected === c.hijriDay;
              const base = `flex min-h-[48px] flex-col items-center justify-center rounded-xl border text-center sm:min-h-[64px] ${isToday ? "border-brown border-2" : "border-cream-300"}`;
              const inner = (<>
                <span className="font-head text-lg font-bold leading-none">{c.hijriDay}</span>
                <span className="text-[10px] text-brown-600 sm:text-xs">{c.gregorian.toLocaleDateString("en-GB", { day: "numeric", timeZone: "Asia/Kolkata" })}</span>
                {has && <span aria-hidden className="mt-0.5 h-1.5 w-1.5 rounded-full bg-amber" />}
              </>);
              return has ? (
                <Link key={c.hijriDay} role="gridcell" href={href({ day: c.hijriDay })} scroll={false} aria-current={isToday ? "date" : undefined} aria-selected={isSel}
                  aria-label={`${c.hijriDay} ${monthName}, ${s.cal.hasEvents}`} className={`${base} ${isSel ? "bg-brown text-amber-soft" : "bg-amber-pale hover:bg-amber-soft"} ${focus}`}>{inner}</Link>
              ) : (
                <div key={c.hijriDay} role="gridcell" aria-current={isToday ? "date" : undefined} className={`${base} bg-cream-50`}>{inner}</div>
              );
            })}
          </div>
        </div>
        <p className="mt-3 text-xs text-brown-600"><span aria-hidden className="mr-1 inline-block h-2 w-2 rounded-full bg-amber" />{s.cal.hasEvents}</p>
      </Card>

      <section aria-live="polite" className="mt-6">
        <h2 className="font-head text-[color:var(--heading)] text-2xl">{s.cal.eventsOn}{selectedEvents ? `: ${selected} ${monthName}` : ""}</h2>
        {selectedEvents === null ? <p className="mt-2 text-brown-600">{s.cal.pick}</p>
          : selectedEvents.length === 0 ? <p className="mt-2 text-brown-600">{s.cal.none}</p>
          : <div className="mt-3"><LinkChips items={selectedEvents.map((e) => ({ href: `/events/${e.slug}`, label: `${tr(e.name, locale)}${e.yearHijri != null ? ` (${e.yearHijri} ${s.ah})` : ""}` }))} /></div>}
      </section>

      <nav aria-label={s.cal.adj} className="mt-8">
        <h2 className="font-head text-[color:var(--heading)] text-xl">{s.cal.adj}</h2>
        <p className="mb-2 text-sm text-brown-600">{s.cal.adjHint}</p>
        <ul className="flex flex-wrap gap-2">
          {[-2, -1, 0, 1, 2].map((a) => (
            <li key={a}><Chip href={href({ adj: a, day: 0 })} active={adj === a}>{a > 0 ? `+${a}` : a} {s.cal.adjDays}</Chip></li>
          ))}
        </ul>
      </nav>
      <p className="mt-6 text-xs text-brown-600">{s.cal.note}{monthEvents.some((e) => e.demo) ? ` ${s.demoNote}` : ""}</p>
    </>
  );
}
