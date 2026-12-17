// Book cross-links on the website, built from the existing Section / LinkChips pieces (same look as event and place pages).
import { LinkChips, Section } from "@/components/entities/bits";
import { BS } from "@/i18n/strings-books";
import type { Locale } from "@/i18n/messages";
import { tr } from "@/lib/content/types";
import { LINK_KINDS } from "@/lib/books/links-def";
import { hasRelated, type BookCitation, type RelatedGroups } from "@/lib/books/links";

/** "Related content" on a book or chapter page: one row of chips per kind (eras, articles, places, ...). */
export function RelatedContent({ groups, locale }: { groups: RelatedGroups | null; locale: Locale }) {
  if (!groups || !hasRelated(groups)) return null;
  const s = BS[locale];
  return (
    <Section title={s.related}>
      <div className="flex flex-col gap-5">
        {LINK_KINDS.filter((k) => groups[k].length > 0).map((k) => (
          <div key={k}>
            <h3 className="mb-2 text-sm font-bold text-brown-500">{s.groups[k]}</h3>
            <LinkChips items={groups[k].map((i) => ({ href: i.href, label: tr(i.label, locale) }))} />
          </div>
        ))}
      </div>
    </Section>
  );
}

/** "In books" on an era / article / place / event / map page: the books and chapters that link to it. */
export function InBooks({ items, locale }: { items: BookCitation[]; locale: Locale }) {
  if (!items.length) return null;
  const s = BS[locale];
  return (
    <Section title={s.inBooks}>
      <LinkChips items={items.map((c) => ({
        href: c.href,
        label: c.chapter ? `${tr(c.book, locale)} · ${s.chapter(c.chapter.number)}: ${tr(c.chapter.name, locale)}` : tr(c.book, locale),
      }))} />
    </Section>
  );
}
