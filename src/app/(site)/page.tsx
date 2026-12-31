import Link from "next/link";
import { BookOpen, Sparkles, Star } from "lucide-react";
import { HomeHero } from "@/components/home/home-hero";
import { SearchBox } from "@/components/site/search-box";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";
import { getS } from "@/i18n/strings-browse";
import { toHijri } from "@/lib/hijri";
import { getAppSettings } from "@/lib/content/settings";
import { tr } from "@/lib/content/types";
import { getCurrentUser } from "@/server/session";
import { getMyContinueReading } from "@/lib/content/user-data";
import {
  countArticlesWithAudio, getDailyStory, getFeaturedArticle, getOnThisDay, getRecentArticles, getTimeline, listBanners, listEras, listPaths, listPeople,
} from "@/lib/content/repo";
import { ArticleCard } from "@/components/browse/article-card";
import { CardGrid, EraRow } from "@/components/browse/era-card";
import { ContinueReadingCard, FeaturedArticle, OnThisDayCard } from "@/components/home/today-panels";
import { VolumeShelf } from "@/components/books/volumes";
import { BS } from "@/i18n/strings-books";
import { listBooks } from "@/lib/books/repo";
import { splitVolumes } from "@/lib/books/volumes";
import { AudioNote, HomeSection, PathsSection, PeopleSection, QuickAccess, SeeAll, TimelinePreview } from "@/components/home/home-lists";

/** Decorative eight-point star used on the welcome strip. */
const StarPattern = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 240 240" fill="none" stroke="currentColor" strokeWidth="2" strokeOpacity=".4" className={className}>
    <circle cx="120" cy="120" r="112" /><circle cx="120" cy="120" r="42" />
    {[0, 22.5, 45, 67.5].map((a) => <rect key={a} x="62" y="62" width="116" height="116" transform={`rotate(${a} 120 120)`} />)}
  </svg>
);

export default async function Home() {
  const { locale, t } = await getMessages();
  const s = getS(locale);
  const hijri = toHijri(new Date(), (await getAppSettings()).hijriAdjustDays);
  const [banners, eras, featured, daily, today, people, timeline, paths, recent, audioCount, books] = await Promise.all([
    listBanners(), listEras(), getFeaturedArticle(), getDailyStory(), getOnThisDay(hijri.month, hijri.day),
    listPeople(), getTimeline(), listPaths(), getRecentArticles(6), countArticlesWithAudio(), listBooks(),
  ]);
  const { volumes } = splitVolumes(books);
  const user = await getCurrentUser();
  const cont = user ? await getMyContinueReading() : null;
  const featuredEras = (eras.some((e) => e.featured) ? eras.filter((e) => e.featured) : eras).slice(0, 6);

  return (
    <>
      <HomeHero eyebrow={s.heroEyebrow} title={s.heroTitle} subtitle={s.heroSub}>
        <div className="mt-1.5 max-w-[540px]"><SearchBox label={t.common.search} placeholder={s.searchPlaceholder} locale={locale} /></div>
        <QuickAccess s={s} />
      </HomeHero>

      {banners.length > 0 && (
        <section aria-label={s.welcome} className="mt-3 space-y-3 sm:mt-5">
          {banners.map((b) => {
            const body = (
              <Card className="relative flex items-center gap-4 max-sm:gap-3 max-sm:px-3.5 max-sm:py-2 overflow-hidden border-amber-soft bg-gradient-to-r from-amber-pale via-[color:var(--strip-mid)] to-[color:var(--strip-end)] px-5 py-4 sm:px-7">
                <BookOpen aria-hidden size={34} strokeWidth={1.6} className="max-sm:size-6 shrink-0 text-[color:var(--icon-amber)]" />
                <div className="relative min-w-0">
                  <b className="font-head text-lg leading-snug max-sm:block max-sm:truncate max-sm:text-[clamp(13px,3.6vw,15px)] sm:text-xl">{tr(b.title, locale)}</b>
                  {b.subtitle && <p className="text-sm max-sm:truncate max-sm:text-[12px]">{tr(b.subtitle, locale)}</p>}
                </div>
                <StarPattern className="absolute -end-6 top-1/2 hidden size-40 -translate-y-1/2 text-amber sm:block" />
              </Card>
            );
            return b.href ? <Link key={b.id} href={b.href} className="block">{body}</Link> : <div key={b.id}>{body}</div>;
          })}
        </section>
      )}

      {/* Today: four picture cards in a 2 x 2 grid (three in a row on phones, where a tap opens the details in a sheet); each still turns over for details and actions. */}
      <div className="card-strip mt-2 sm:mt-5 sm:grid sm:gap-4 md:grid-cols-2">
        <ContinueReadingCard s={s} locale={locale} signedIn={!!user} item={cont ? { slug: cont.slug, title: tr(cont.title, locale), percent: cont.percent } : null} />
        <OnThisDayCard s={s} locale={locale} hijri={hijri} events={today} />
        <FeaturedArticle a={featured} s={s} locale={locale} heading={s.todayFeatured} icon={Star} art="lantern" />
        <FeaturedArticle a={daily} s={s} locale={locale} heading={s.dailyStory} icon={Sparkles} art="books" />
      </div>

      {volumes.some((v) => v.book) && (
        <HomeSection id="home-volumes" title={BS[locale].volumes} action={<SeeAll href="/books">{BS[locale].allBooks}</SeeAll>}>
          <VolumeShelf volumes={volumes} locale={locale} />
        </HomeSection>
      )}

      <HomeSection id="home-eras" title={s.featuredEras} action={<SeeAll href="/explore#eras">{s.allEras}</SeeAll>}>
        {featuredEras.length === 0 ? <EmptyState title={s.noEras} /> : (
          <CardGrid cols={2} strip>
            {featuredEras.map((e) => (
              <li key={e.slug}><EraRow era={e} locale={locale} s={s} /></li>
            ))}
          </CardGrid>
        )}
      </HomeSection>

      <PeopleSection people={people.slice(0, 6)} s={s} locale={locale} />
      <TimelinePreview items={timeline.slice(0, 5)} s={s} locale={locale} />
      <PathsSection paths={paths} s={s} locale={locale} />

      <HomeSection id="home-recent" title={s.recent} action={<SeeAll href="/articles">{s.allArticles}</SeeAll>}>
        {recent.length === 0 ? <EmptyState title={s.noArticlesYet} /> : (
          <CardGrid strip>
            {recent.map((a) => (
              <li key={a.slug}><ArticleCard a={a} locale={locale} s={s} titleOnly /></li>
            ))}
          </CardGrid>
        )}
      </HomeSection>

      <AudioNote count={audioCount} s={s} />
    </>
  );
}
