import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpenCheck } from "lucide-react";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { tr, type Article, type L10n, type Reference } from "@/lib/content/types";

type Rel = { name: L10n; href: string };
const box = "rounded-2xl border border-[color:var(--line)] bg-[color:var(--card)] p-5";

function refLine(r: Reference) {
  return [r.title, r.author, r.volume && `കാലക്രമം ${r.volume}`, r.page && `p. ${r.page}`, r.no && `No. ${r.no}`].filter(Boolean).join(", ");
}

/** Sources, review stamp, related entities, quiz card and prev/next. Only shows what the data actually contains. */
export function ArticleEndMatter({ locale, references, reviewedBy, people, events, places, quiz, prev, next }: {
  locale: Locale; references: Reference[]; reviewedBy?: { name: string; date: string };
  people: Rel[]; events: Rel[]; places: Rel[];
  quiz?: { slug: string; title: L10n };
  prev: Article | null; next: Article | null;
}) {
  const s = S[locale].reader;
  const groups: [string, Rel[]][] = [[s.people, people], [s.events, events], [s.places, places]];
  return (
    <div className="flex flex-col gap-7">
      {quiz && (
        <section aria-labelledby="end-quiz" className={`${box} flex flex-wrap items-center gap-4`}>
          <BookOpenCheck size={28} aria-hidden className="text-[color:var(--brand)]" />
          <div className="min-w-0 flex-1">
            <h2 id="end-quiz" className="font-head text-[color:var(--heading)] text-lg font-bold">{s.quizTitle}</h2>
            <p className="text-sm text-[color:var(--muted)]">{tr(quiz.title, locale)} · {s.quizHint}</p>
          </div>
          <Link href={`/quizzes/${quiz.slug}`} className="inline-flex min-h-12 items-center rounded-xl bg-[color:var(--brand)] px-5 font-bold text-[color:var(--bg)]">{s.quizStart}</Link>
        </section>
      )}

      <section aria-labelledby="sources-h">
        <h2 id="sources-h" className="font-head text-[color:var(--heading)] text-xl font-bold">{s.sources}</h2>
        {references.length > 0 ? (
          <ol className="mt-3 list-decimal ps-6 text-[15px] leading-relaxed">
            {references.map((r) => (
              <li key={r.id} className="py-1">
                {refLine(r)}
                {r.disputed && <span className="ms-2 rounded-full bg-amber/30 px-2 py-0.5 text-xs font-bold">{s.disputed}</span>}
              </li>
            ))}
          </ol>
        ) : (
          <p role="note" className={`${box} mt-3 text-[15px]`}>{s.sourcesPending}</p>
        )}
        {reviewedBy && (
          <p className="mt-3 text-sm font-semibold text-[color:var(--muted)]">{s.reviewedBy}: {reviewedBy.name} · <time dateTime={reviewedBy.date}>{reviewedBy.date}</time></p>
        )}
      </section>

      {groups.some(([, l]) => l.length > 0) && (
        <section aria-labelledby="related-h">
          <h2 id="related-h" className="font-head text-[color:var(--heading)] text-xl font-bold">{s.related}</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            {groups.filter(([, l]) => l.length > 0).map(([label, list]) => (
              <div key={label} className={box}>
                <h3 className="text-sm font-bold text-[color:var(--muted)]">{label}</h3>
                <ul className="mt-1">
                  {list.map((r) => (
                    <li key={r.href}><Link href={r.href} className="flex min-h-11 items-center font-semibold text-[color:var(--brand)] underline underline-offset-4">{tr(r.name, locale)}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      <nav aria-label={`${s.prev} / ${s.next}`} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,360px)_minmax(0,360px)] lg:justify-between">
        {prev ? (
          <Link href={`/articles/${prev.slug}`} className={`${box} flex min-h-11 flex-col gap-1 hover:shadow-md`}>
            <span className="flex items-center gap-1 text-xs font-bold text-[color:var(--muted)]"><ArrowLeft size={14} aria-hidden /> {s.prev}</span>
            <span className="font-head font-bold">{tr(prev.title, locale)}</span>
          </Link>
        ) : <span className="max-sm:hidden" />}
        {next && (
          <Link href={`/articles/${next.slug}`} className={`${box} flex min-h-11 flex-col gap-1 text-end hover:shadow-md sm:col-start-2`}>
            <span className="flex items-center justify-end gap-1 text-xs font-bold text-[color:var(--muted)]">{s.next} <ArrowRight size={14} aria-hidden /></span>
            <span className="font-head font-bold">{tr(next.title, locale)}</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
