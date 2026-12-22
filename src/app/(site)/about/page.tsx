import type { Metadata } from "next";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { integrations } from "@/lib/env";
import { PageHero } from "@/components/site/page-hero";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ContactForm } from "@/components/info/contact-form";

export const metadata: Metadata = { title: "ഞങ്ങളുടെ ഉറവിടങ്ങളും പരിശോധനാ രീതിയും" };

export default async function AboutPage() {
  const { locale } = await getMessages();
  const s = S[locale].about;
  const blocks = [
    { id: "sources", h: s.sources, p: s.sourcesBody },
    { id: "review", h: s.review, p: s.reviewBody },
    { id: "disputes", h: s.disputes, p: s.disputesBody },
    { id: "respect", h: s.respect, p: s.respectBody },
  ];
  return (
    <div className="pb-16">
      <PageHero title={s.title} subtitle={s.subtitle} />
      <div className="mx-auto mt-8 grid max-w-3xl gap-5">
        {blocks.map((b) => (
          <section key={b.id} id={b.id} aria-labelledby={`${b.id}-h`}>
            <Card className="p-5 sm:p-6">
              <h2 id={`${b.id}-h`} className="mb-2 font-head text-[color:var(--heading)] text-2xl">{b.h}</h2>
              <p className="leading-8">{b.p}</p>
            </Card>
          </section>
        ))}
        <section id="panel" aria-labelledby="panel-h">
          <Card className="p-5 sm:p-6">
            <h2 id="panel-h" className="mb-2 flex flex-wrap items-center gap-3 font-head text-[color:var(--heading)] text-2xl">{s.panel} <Badge tone="amber">{s.tbc}</Badge></h2>
            <p className="leading-8">{s.panelBody}</p>
          </Card>
        </section>
        <section id="contact" aria-labelledby="contact-h" className="scroll-mt-24">
          <Card className="p-5 sm:p-6">
            <h2 id="contact-h" className="mb-2 font-head text-[color:var(--heading)] text-2xl">{s.contact}</h2>
            <p className="mb-5 leading-8">{s.contactBody}</p>
            <ContactForm locale={locale} smtp={integrations.smtp} />
          </Card>
        </section>
      </div>
    </div>
  );
}
