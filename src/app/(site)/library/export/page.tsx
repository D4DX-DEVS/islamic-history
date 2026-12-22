import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { getLS } from "@/i18n/strings-library";
import { tr } from "@/lib/content/types";
import { getMyHighlights } from "@/lib/content/user-data";
import { getCurrentUser } from "@/server/session";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/states";
import { PrintButton } from "@/components/library/print-button";

export const metadata: Metadata = { title: "ഹൈലൈറ്റുകളും കുറിപ്പുകളും", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ExportPage() {
  const { locale } = await getMessages();
  const s = getLS(locale);
  const user = await getCurrentUser();
  if (!user) return <EmptyState title={s.signInTitle} hint={s.signInHint} action={<Button asChild size="sm" className="mt-3"><Link href="/sign-in">{s.signIn}</Link></Button>} />;
  const items = await getMyHighlights();
  const date = new Intl.DateTimeFormat(locale === "ml" ? "ml-IN" : "en-GB", { dateStyle: "medium" });
  const groups = new Map<string, { title: string; rows: typeof items }>();
  for (const h of items) { const g = groups.get(h.slug) ?? { title: tr(h.articleTitle, locale), rows: [] }; g.rows.push(h); groups.set(h.slug, g); }

  return (
    <div className="pb-16">
      <style>{`@media print{header,footer,nav,.no-print{display:none!important}body{background:#fff!important;color:#000!important}.export-group{break-inside:avoid-page}.export-item{break-inside:avoid}a{color:inherit;text-decoration:none}}`}</style>
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <Link href="/library" className="inline-flex min-h-11 items-center font-semibold text-brown-500 underline-offset-4 hover:underline">← {s.back}</Link>
        {items.length > 0 && <PrintButton label={s.exportPrint} />}
      </div>
      <p className="no-print mb-4 text-sm text-brown-600">{s.exportNote}</p>
      <h1 className="font-head text-[color:var(--heading)] text-3xl">{s.exportHeading}</h1>
      <p className="mb-6 text-sm text-brown-600">{s.exportDate}: {date.format(new Date())}</p>
      {items.length === 0 ? <p>{s.exportEmpty}</p> : [...groups.entries()].map(([slug, g]) => (
        <section key={slug} className="export-group mb-6">
          <h2 className="mb-2 font-head text-[color:var(--heading)] text-xl font-bold">{g.title}</h2>
          <ul className="grid gap-3">
            {g.rows.map((h) => (
              <li key={h.id} className="export-item rounded-xl border border-cream-300 p-3">
                <blockquote lang={h.lang} className="leading-7">{h.text}</blockquote>
                {h.note && <p className="mt-1 whitespace-pre-wrap text-sm"><b>{s.noteLabel}:</b> {h.note}</p>}
                <p className="mt-1 text-xs text-brown-600"><time dateTime={h.createdAt.toISOString()}>{date.format(h.createdAt)}</time> · /articles/{slug}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
