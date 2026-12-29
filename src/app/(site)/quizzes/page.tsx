import type { Metadata } from "next";
import { getFlags } from "@/lib/flags";
import { notFound } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-reader";
import { tr } from "@/lib/content/types";
import { listQuizzes } from "@/lib/content/repo";
import { PageHero } from "@/components/site/page-hero";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await getMessages();
  return { title: S[locale].quiz.listTitle };
}

export default async function QuizzesPage() {
  if (!(await getFlags()).featureQuizzes) notFound();
  const { locale, t } = await getMessages();
  const s = S[locale].quiz;
  const quizzes = await listQuizzes();
  return (
    <div className="pb-16">
      <PageHero title={s.listTitle} subtitle={s.listLead} />
      <div className="mt-8">
        {quizzes.length === 0 ? (
          <EmptyState title={t.states.emptyTitle} />
        ) : (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {quizzes.map((z) => (
              <li key={z.slug}>
                <EntityCard href={`/quizzes/${z.slug}`} tag={`${z.questions.length} ${s.questions}`} title={tr(z.title, locale)} meta={s.start + " →"} demo={z.demo} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
