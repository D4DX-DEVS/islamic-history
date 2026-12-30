import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/site/page-hero";
import { EmptyState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";
import { getS } from "@/i18n/strings-browse";
import { getArticlesBySlugs, listGlossary } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { groupByLetter } from "@/components/browse/format";

export const metadata: Metadata = { title: "ചരിത്ര നിഘണ്ടു" };

export default async function GlossaryPage() {
  const { locale } = await getMessages();
  const s = getS(locale);
  const terms = await listGlossary();
  const groups = groupByLetter(terms, (g) => g.term.ml);
  const slugs = [...new Set(terms.flatMap((g) => g.articleSlugs))];
  const arts = new Map((await getArticlesBySlugs(slugs)).map((a) => [a.slug, a])); // one query instead of one per article

  return (
    <>
      <PageHero title={s.glossaryTitle} subtitle={s.glossarySub} ruled />
      {terms.length === 0 ? <div className="mt-8"><EmptyState title={s.glossaryEmpty} /></div> : (
        <>
          <nav aria-label={s.jumpTo} className="mt-6">
            <ul className="flex list-none flex-wrap gap-2 p-0">
              {groups.map((g) => (
                <li key={g.letter}>
                  <a href={`#letter-${g.letter}`} className="inline-flex size-11 items-center justify-center rounded-full border border-cream-400 font-head text-lg hover:bg-cream-200 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">{g.letter}</a>
                </li>
              ))}
            </ul>
          </nav>
          {groups.map((g) => (
            <section key={g.letter} id={`letter-${g.letter}`} className="mt-8 scroll-mt-24">
              <h2 className="font-head text-[color:var(--heading)] text-2xl">{g.letter}</h2>
              <dl className="mt-2 space-y-3">
                {g.items.map((t) => (
                  <div key={t.slug} id={t.slug} className="scroll-mt-24 rounded-card border border-cream-300 bg-cream-50 p-4">
                    <dt className="flex flex-wrap items-baseline gap-x-3">
                      <span className="font-head text-xl font-bold">{t.term.ml}</span>
                      {t.termAr && <span lang="ar" className="arabic text-xl">{t.termAr}</span>}
                      <span className="text-brown-600">{t.term.en}</span>
                    </dt>
                    <dd className="mt-1">
                      <p>{tr(t.short, locale)}</p>
                      {t.articleSlugs.length > 0 && (
                        <p className="mt-2 text-sm text-brown-600">
                          {s.relatedArticles}:{" "}
                          {t.articleSlugs.map((as, i) => {
                            const a = arts.get(as);
                            return a ? <span key={as}>{i > 0 && ", "}<Link href={`/articles/${as}`} className="font-semibold underline underline-offset-4">{tr(a.title, locale)}</Link></span> : null;
                          })}
                        </p>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </>
      )}
    </>
  );
}
