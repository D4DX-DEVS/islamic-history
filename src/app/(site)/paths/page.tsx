import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { listPaths } from "@/lib/content/repo";
import { tr } from "@/lib/content/types";
import { PageHero } from "@/components/site/page-hero";
import { CardHover } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { DemoBadge } from "@/components/content/demo-badge";

export const metadata: Metadata = { title: "Learning paths" };

export default async function PathsPage() {
  const { locale } = await getMessages();
  const s = S[locale].paths;
  const paths = await listPaths();
  return (
    <div className="pb-16">
      <PageHero title={s.title} subtitle={s.subtitle} />
      <p className="mt-4 text-sm text-brown-600">{s.progressNote}</p>
      <div className="mt-6">
        {paths.length === 0 ? (
          <EmptyState title={s.empty} hint={s.emptyHint} />
        ) : (
          <ul className="grid gap-5 md:grid-cols-2">
            {paths.map((p) => (
              <li key={p.slug}>
                <Link href={`/paths/${p.slug}`} className="block h-full rounded-card focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
                  <CardHover className="flex h-full flex-col gap-2 p-5">
                    <span className="flex flex-wrap items-center gap-2">{p.demo && <DemoBadge />}{p.certificate && <Badge tone="info">{s.certificate}</Badge>}</span>
                    <h2 className="font-head text-2xl leading-snug">{tr(p.title, locale)}</h2>
                    <p className="text-sm leading-7 text-brown-600">{tr(p.description, locale)}</p>
                    <p className="mt-auto flex items-center justify-between pt-2 text-sm font-semibold">
                      <span>{s.items(p.itemCount)}</span>
                      <span aria-label="progress">{s.progress(0, p.itemCount)}</span>
                    </p>
                  </CardHover>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
