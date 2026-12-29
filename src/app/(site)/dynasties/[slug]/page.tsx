import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHero, SectionHeading } from "@/components/site/page-hero";
import { EmptyState } from "@/components/ui/states";
import { EntityCard } from "@/components/content/entity-card";
import { getMessages } from "@/i18n/server";
import { getS } from "@/i18n/strings-browse";
import { getDynasty, getEra, getPerson } from "@/lib/content/repo";
import { tr, type Person } from "@/lib/content/types";
import { yearRange } from "@/components/browse/format";
import { getBookCitations } from "@/lib/books/links";
import { InBooks } from "@/components/books/related-links";
import { CardGrid } from "@/components/browse/era-card";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await getDynasty((await params).slug);
  if (!d) return {};
  const { locale } = await getMessages();
  return { title: tr(d.name, locale), description: tr(d.description, locale) };
}

export default async function DynastyPage({ params }: P) {
  const d = await getDynasty((await params).slug);
  if (!d) notFound();
  const { locale } = await getMessages();
  const s = getS(locale);
  const inBooks = await getBookCitations("dynasty", d.slug);
  const era = d.eraSlug ? await getEra(d.eraSlug) : null;
  const rulers = (await Promise.all(d.rulerSlugs.map(getPerson))).filter((p): p is Person => !!p);
  const period = yearRange(d.startHijri, d.endHijri, s.hijriUnit);
  return (
    <>
      <PageHero eyebrow={s.dynastyTitle} title={tr(d.name, locale)} subtitle={tr(d.description, locale)}>
        <p className="mt-2 flex flex-wrap gap-x-5 font-semibold text-amber-soft">
          {period && <span>{s.period}: {period}</span>}
          {d.capital && <span>{s.capital}: {d.capital}</span>}
        </p>
      </PageHero>
      {era && (
        <p className="mt-6">{s.relatedEra}: <Link href={`/eras/${era.slug}`} className="font-semibold underline underline-offset-4">{tr(era.name, locale)}</Link></p>
      )}
      <SectionHeading title={s.rulers} />
      {rulers.length === 0 ? <EmptyState title={s.noRulers} /> : (
        <CardGrid>
          {rulers.map((p) => <li key={p.slug}><EntityCard href={`/people/${p.slug}`} title={tr(p.name, locale)} meta={tr(p.role, locale)} demo={p.demo} /></li>)}
        </CardGrid>
      )}
      <InBooks items={inBooks} locale={locale} />
    </>
  );
}
