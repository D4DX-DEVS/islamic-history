import type { Metadata } from "next";
import { getFlags } from "@/lib/flags";
import { notFound } from "next/navigation";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { integrations } from "@/lib/env";
import { PageHero } from "@/components/site/page-hero";
import { Card } from "@/components/ui/card";
import { DonateForm } from "@/components/info/donate-form";

export const metadata: Metadata = { title: "Sadaqah Jariyah" };

export default async function DonatePage() {
  if (!(await getFlags()).featureDonations) notFound();
  const { locale } = await getMessages();
  const s = S[locale].donate;
  return (
    <div className="pb-16">
      <PageHero title={s.title} subtitle={s.subtitle} />
      <div className="mx-auto mt-8 grid max-w-3xl gap-6">
        <p className="text-lg leading-9">{s.body}</p>
        <Card className="p-5 sm:p-8">
          <DonateForm locale={locale} paymentsConfigured={integrations.payments} />
        </Card>
      </div>
    </div>
  );
}
