import Link from "next/link";
import { PageHero, SectionHeading } from "@/components/site/page-hero";
import { SearchBox } from "@/components/site/search-box";
import { Card } from "@/components/ui/card";
import { getMessages } from "@/i18n/server";
import { getS } from "@/i18n/strings-browse";
import { toHijri } from "@/lib/hijri";
import { getAppSettings } from "@/lib/content/settings";
import { tr } from "@/lib/content/types";
import { getCurrentUser } from "@/server/session";
import { getMyContinueReading } from "@/lib/content/user-data";
import {
  getDailyStory, getFeaturedArticle, getOnThisDay, getRecentArticles, getTimeline, listArticles, listBanners, listEras, listPaths, listPeople,
} from "@/lib/content/repo";
import { ArticleCard } from "@/components/browse/article-card";
import { CardGrid, EraCard, eraCounts } from "@/components/browse/era-card";
import { ContinueReadingCard, FeaturedArticle, OnThisDayCard } from "@/components/home/today-panels";
import { AudioNote, PathsSection, PeopleSection, QuickAccess, SeeAll, TimelinePreview } from "@/components/home/home-lists";

export default async function Home() {
  const { locale, t } = await getMessages();
  const s = getS(locale);
  const hijri = toHijri(new Date(), (await getAppSettings()).hijriAdjustDays);
  const [banners, eras, featured, daily, today, people, timeline, paths, recent, all] = await Promise.all([
    listBanners(), listEras(), getFeaturedArticle(), getDailyStory(), getOnThisDay(hijri.month, hijri.day),
    listPeople(), getTimeline(), listPaths(), getRecentArticles(6), listArticles(),
  ]);
  const user = await getCurrentUser();
  const cont = user ? await getMyContinueReading() : null;
  const counts = await eraCounts(eras, listArticles);
  const featuredEras = (eras.some((e) => e.featured) ? eras.filter((e) => e.featured) : eras).slice(0, 6);

  return (
    <>
      <PageHero eyebrow={s.heroEyebrow} title={s.heroTitle} subtitle={s.heroSub}>
        <div className="mt-4 max-w-2xl"><SearchBox label={t.common.search} placeholder={s.searchPlaceholder} /></div>
        <QuickAccess s={s} />
      </PageHero>

      {banners.length > 0 && (
        <section aria-label="Announcements" className="mt-6 space-y-3">
          {banners.map((b) => {
            const body = (
              <Card className="border-amber bg-amber-pale p-4">
                <b className="font-head text-lg">{tr(b.title, locale)}</b>
                {b.subtitle && <p className="text-sm">{tr(b.subtitle, locale)}</p>}
              </Card>
            );
            return b.href ? <Link key={b.id} href={b.href} className="block">{body}</Link> : <div key={b.id}>{body}</div>;
          })}
        </section>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <ContinueReadingCard s={s} locale={locale} signedIn={!!user} item={cont ? { slug: cont.slug, title: tr(cont.title, locale), percent: cont.percent } : null} />
        <OnThisDayCard s={s} locale={locale} hijri={hijri} events={today} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <FeaturedArticle a={featured} s={s} locale={locale} heading={s.todayFeatured} />
        <FeaturedArticle a={daily} s={s} locale={locale} heading={s.dailyStory} />
      </div>

      <section>
        <SectionHeading title={s.featuredEras} action={<SeeAll href="/explore#eras">{s.allEras}</SeeAll>} />
        <CardGrid>
          {featuredEras.map((e) => (
            <li key={e.slug}><EraCard era={e} count={counts[e.slug] ?? 0} locale={locale} s={s} /></li>
          ))}
        </CardGrid>
      </section>

      <PeopleSection people={people.slice(0, 6)} s={s} locale={locale} />
      <TimelinePreview items={timeline.slice(0, 5)} s={s} locale={locale} />
      <PathsSection paths={paths} s={s} locale={locale} />

      <section>
        <SectionHeading title={s.recent} action={<SeeAll href="/articles">{s.allArticles}</SeeAll>} />
        <CardGrid>
          {recent.map((a) => (
            <li key={a.slug}><ArticleCard a={a} locale={locale} s={s} /></li>
          ))}
        </CardGrid>
      </section>

      <AudioNote count={all.filter((a) => a.audioUrl).length} s={s} />
    </>
  );
}
