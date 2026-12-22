import type { Metadata } from "next";
import Link from "next/link";
import { getMessages } from "@/i18n/server";
import { S } from "@/i18n/strings-account";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "സ്വകാര്യതാ നയം (കരട്)" };

export default async function PrivacyPage() {
  const { locale } = await getMessages();
  const s = S[locale].privacy;
  return (
    <article className="mx-auto max-w-3xl pb-16">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Badge tone="danger">DRAFT</Badge>
        <span className="text-sm text-brown-600">{s.updated}</span>
      </div>
      <h1 className="mb-4 font-head text-[color:var(--heading)] text-4xl">{s.title}</h1>
      <p role="note" className="mb-6 rounded-xl border border-[#E4B0A6] bg-[#FBEAE6] p-4 font-semibold leading-7">{s.draft}</p>
      <p className="mb-8 text-lg leading-9">{s.intent}</p>
      <div className="grid gap-6">
        {s.sections.map((sec, i) => (
          <section key={sec.h}>
            <h2 className="mb-2 font-head text-[color:var(--heading)] text-2xl">{i + 1}. {sec.h}</h2>
            <p className="leading-8">{sec.p}</p>
          </section>
        ))}
      </div>
      <p className="mt-8"><Link href="/about#contact" className="font-semibold text-brown-500 underline underline-offset-4">{s.contactLink}</Link></p>
    </article>
  );
}
