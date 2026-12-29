import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { Chip, yearLabel } from "@/components/entities/bits";
import { getOnThisDay } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { HIJRI_MONTHS, toHijri } from "@/lib/hijri";
import { getAppSettings } from "@/lib/content/settings";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "ചരിത്രത്തിൽ ഈ ദിവസം", description: "ഇന്നത്തെ ഹിജ്റ തീയതിയിൽ നടന്ന സംഭവങ്ങൾ." };
export const dynamic = "force-dynamic";

export default async function OnThisDayPage() {
  const { locale } = await getMessages();
  const s = S[locale];
  const now = new Date();
  const h = toHijri(now, (await getAppSettings()).hijriAdjustDays);
  const events = await getOnThisDay(h.month, h.day);
  const greg = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-GB", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(now);
  const hijri = `${h.day} ${HIJRI_MONTHS[locale][h.month - 1]} ${h.year} ${s.ah}`;

  return (
    <>
      <PageHero eyebrow={s.otd.today} title={s.otd.title} subtitle={`${hijri} · ${greg}`} />
      {events.length === 0 ? (
        <div className="mt-8"><EmptyState title={s.otd.empty} hint={s.otd.emptyHint} action={<Chip href="/calendar">{s.otd.cal}</Chip>} /></div>
      ) : (
        <ul className="mt-8 grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {events.map((e) => (
            <li key={e.slug}><EntityCard href={`/events/${e.slug}`} tag={s.events.types[e.type]} title={tr(e.name, locale)} meta={yearLabel(locale, e.yearHijri, e.yearGreg) ?? undefined} demo={e.demo} /></li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-xs text-brown-600">{s.cal.note}{events.some((e) => e.demo) ? ` ${s.demoNote}` : ""}</p>
    </>
  );
}
