import type { Metadata } from "next";
import { PageHero } from "@/components/site/page-hero";
import { getMessages } from "@/i18n/server";
import { getS } from "@/i18n/strings-browse";
import { listDynasties } from "@/lib/content/repo";
import { DynastiesGrid } from "@/components/browse/directory";

export const metadata: Metadata = { title: "രാജവംശങ്ങൾ" };

export default async function DynastiesPage() {
  const { locale } = await getMessages();
  const s = getS(locale);
  return (
    <>
      <PageHero title={s.dynastyTitle} />
      <div className="mt-8"><DynastiesGrid dynasties={await listDynasties()} s={s} locale={locale} /></div>
    </>
  );
}
