import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { DemoBadge } from "@/components/content/demo-badge";
import { Fact, LinkChips, Section, yearLabel } from "@/components/entities/bits";
import { getArticle, getEvent, getPerson, getPlace } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { BookmarkToggle } from "@/components/entities/bookmark-toggle";
import { isBookmarked } from "@/lib/content/user-data";
import { buildMetadata, breadcrumbJsonLd, jsonLdString, personJsonLd } from "@/lib/seo";
import { baseUrl, isDemoEntity } from "@/lib/seo-server";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";
import { getBookCitations } from "@/lib/books/links";
import { InBooks } from "@/components/books/related-links";

type P = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const [p, { locale }] = await Promise.all([getPerson(slug), getMessages()]);
  if (!p) return {};
  return buildMetadata({ title: tr(p.name, locale), description: tr(p.role, locale), path: `/people/${slug}`, base: baseUrl(), locale, noindex: await isDemoEntity("person", slug) });
}

const compact = <T,>(a: (T | null)[]) => a.filter((x): x is T => x != null);

export default async function PersonPage({ params }: P) {
  const { slug } = await params;
  const { locale } = await getMessages();
  const s = S[locale];
  const p = await getPerson(slug);
  if (!p) notFound();
  const bookmarked = await isBookmarked("PERSON", slug);

  const [inBooks, events, articles, places, teachers, students, relPeople] = await Promise.all([
    getBookCitations("person", slug),
    Promise.all(p.eventSlugs.map(getEvent)),
    Promise.all(p.articleSlugs.map(getArticle)),
    Promise.all(p.placeSlugs.map(getPlace)),
    Promise.all(p.teacherSlugs.map(getPerson)),
    Promise.all(p.studentSlugs.map(getPerson)),
    Promise.all(p.relations.map((r) => getPerson(r.slug))),
  ]);
  const pl = (x: { slug: string; name: { ml: string; en: string } }, base: string) => ({ href: `${base}/${x.slug}`, label: tr(x.name, locale) });
  const born = yearLabel(locale, p.birthHijri, p.birthGreg);
  const died = yearLabel(locale, p.deathHijri, p.deathGreg);
  const other = locale === "ml" ? p.name.en : p.name.ml;

  const base = baseUrl();
  const NAME = tr(p.name, locale);
  const jsonLd = [personJsonLd({ base, path: `/people/${slug}`, name: NAME, description: tr(p.role, locale) || undefined, alternateNames: p.alternateNames, birthYear: p.birthGreg, deathYear: p.deathGreg }), breadcrumbJsonLd(baseUrl(), [{ name: locale === "ml" ? "ഇസ്‌ലാമിക ചരിത്രം" : "Islamic History", path: "/" }, { name: locale === "ml" ? "ആളുകൾ" : "People", path: "/people" }, { name: NAME, path: `/people/${slug}` }])];
  return (
    <article className="pb-8">
      {jsonLd.map((j, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(j) }} />)}
      <Link href="/people" className="text-sm font-semibold text-brown-500 underline">← {s.people.back}</Link>
      <header className="mt-4 rounded-[28px] bg-banner px-6 py-8 text-cream sm:px-11">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-amber-soft">{s.people.cat[p.category]} {p.demo && <DemoBadge />}<span className="ms-auto"><BookmarkToggle locale={locale} target="PERSON" slug={slug} initial={bookmarked} /></span></div>
        <h1 className="mt-2 font-head text-3xl leading-[1.4] sm:text-[42px]">{tr(p.name, locale)}</h1>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-cream-300">
          {p.nameAr && <span lang="ar" className="arabic !text-[1.6rem]">{p.nameAr}</span>}
          <span lang={locale === "ml" ? "en" : "ml"}>{other}</span>
        </div>
        {p.title && <p className="mt-2 text-lg text-cream-300">{tr(p.title, locale)}</p>}
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <Section title={s.people.bio}>
            <p className="text-[18px] leading-[2]">{tr(p.bio, locale)}</p>
            {p.demo && <p className="mt-2 text-xs text-brown-600">{s.demoNote}</p>}
          </Section>

          {compact(p.relations.map((r, i) => (relPeople[i] ? { r, o: relPeople[i]! } : null))).length > 0 && (
            <Section title={s.people.family}>
              <ul className="grid gap-2 sm:grid-cols-2">
                {p.relations.map((r, i) => relPeople[i] && (
                  <li key={r.slug + r.kind}><Card className="p-3"><span className="text-xs font-bold text-brown-500">{s.people.rel[r.kind]}</span><br /><Link className="font-semibold underline" href={`/people/${r.slug}`}>{tr(relPeople[i]!.name, locale)}</Link></Card></li>
                ))}
              </ul>
            </Section>
          )}
          {compact(teachers).length > 0 && <Section title={s.people.teachers}><LinkChips items={compact(teachers).map((x) => pl(x, "/people"))} /></Section>}
          {compact(students).length > 0 && <Section title={s.people.students}><LinkChips items={compact(students).map((x) => pl(x, "/people"))} /></Section>}
          {compact(events).length > 0 && <Section title={s.people.events}><LinkChips items={compact(events).map((x) => pl(x, "/events"))} /></Section>}
          {compact(articles).length > 0 && <Section title={s.people.articles}><LinkChips items={compact(articles).map((x) => ({ href: `/articles/${x.slug}`, label: tr(x.title, locale) }))} /></Section>}
          {compact(places).length > 0 && <Section title={s.people.places}><LinkChips items={compact(places).map((x) => pl(x, "/places"))} /></Section>}
          <InBooks items={inBooks} locale={locale} />
        </div>

        <aside aria-label={s.people.role}>
          <Card className="mt-8 p-5">
            <dl className="flex flex-col gap-3">
              {tr(p.role, locale) && <Fact label={s.people.role}>{tr(p.role, locale)}</Fact>}
              {p.kunya && <Fact label={s.people.kunya}>{p.kunya}</Fact>}
              {born && <Fact label={s.people.born}>{born}</Fact>}
              {died && <Fact label={s.people.died}>{died}</Fact>}
              {p.alternateNames.length > 0 && <Fact label={s.people.alt}>{p.alternateNames.join(", ")}</Fact>}
            </dl>
          </Card>
        </aside>
      </div>
    </article>
  );
}
