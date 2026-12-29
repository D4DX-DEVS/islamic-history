import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { EntityCard } from "@/components/content/entity-card";
import { EmptyState } from "@/components/ui/states";
import { Chip, yearLabel } from "@/components/entities/bits";
import { listPeople } from "@/lib/content/repo";
import { tr, type PersonCategory } from "@/lib/content/types";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-entities";

export const metadata: Metadata = { title: "വ്യക്തിത്വങ്ങൾ", description: "ഇസ്‌ലാമിക ചരിത്രത്തിലെ ഖലീഫമാർ, സ്വഹാബികൾ, പണ്ഡിതർ, ഭരണാധികാരികൾ." };

const CATS: PersonCategory[] = ["PROPHET", "SAHABA", "AHL_BAYT", "CALIPH", "SCHOLAR", "RULER", "SCIENTIST", "KERALA_FIGURE", "OTHER"];

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { locale } = await getMessages();
  const s = S[locale];
  const sp = await searchParams;
  const category = CATS.find((c) => c === sp.category);
  const all = await listPeople();
  const people = category ? all.filter((p) => p.category === category) : all;
  const present = CATS.filter((c) => all.some((p) => p.category === c));
  const groups = (category ? [category] : present).map((c) => ({ c, list: people.filter((p) => p.category === c) })).filter((g) => g.list.length);

  return (
    <>
      <PageHero eyebrow={s.people.category} title={s.people.title} subtitle={s.people.sub} />
      <nav aria-label={s.people.category} className="mt-6">
        <ul className="chip-row gap-2 max-sm:-mx-4 max-sm:px-4">
          <li><Chip href="/people" active={!category}>{s.all}</Chip></li>
          {present.map((c) => <li key={c} className={category === c ? "max-sm:order-first" : undefined}><Chip href={`/people?category=${c}`} active={category === c}>{s.people.cat[c]}</Chip></li>)}
        </ul>
      </nav>
      <p className="mt-4 text-sm text-brown-600" aria-live="polite">{people.length} {s.people.count}</p>
      {groups.length === 0 ? (
        <div className="mt-6"><EmptyState title={locale === "ml" ? "ഒന്നും കണ്ടെത്തിയില്ല" : "Nothing found"} hint={s.people.emptyHint} /></div>
      ) : groups.map(({ c, list }) => (
        <section key={c} aria-labelledby={`g-${c}`} className="mt-8">
          <h2 id={`g-${c}`} className="mb-3 font-head text-[color:var(--heading)] text-2xl">{s.people.cat[c]}</h2>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {list.map((p) => (
              <li key={p.slug}>
                <EntityCard href={`/people/${p.slug}`} tag={s.people.cat[p.category]} title={tr(p.name, locale)} meta={tr(p.role, locale)}
                  sub={yearLabel(locale, p.deathHijri, p.deathGreg) ? `${s.people.died}: ${yearLabel(locale, p.deathHijri, p.deathGreg)}` : undefined} demo={p.demo} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {all.some((p) => p.demo) && <p className="mt-8 text-xs text-brown-600">{s.demoNote}</p>}
    </>
  );
}
