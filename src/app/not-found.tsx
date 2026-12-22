import Link from "next/link";
import { SearchX } from "lucide-react";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { getMessages } from "@/i18n/server";

export const metadata = { title: "404", robots: { index: false } };

const TEXT = {
  ml: { title: "പേജ് കണ്ടെത്തിയില്ല", body: "നിങ്ങൾ തിരഞ്ഞ പേജ് നിലവിലില്ല, അല്ലെങ്കിൽ നീക്കം ചെയ്തിരിക്കാം.", home: "ഹോമിലേക്ക്", search: "തിരയുക" },
  en: { title: "Page not found", body: "The page you looked for does not exist, or may have been moved.", home: "Go home", search: "Search" },
} as const;

export default async function NotFound() {
  const { locale } = await getMessages();
  const t = TEXT[locale];
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto flex max-w-[640px] flex-col items-center gap-4 px-4 py-20 text-center">
        <SearchX size={44} className="text-brown-500" aria-hidden />
        <p className="font-ui text-sm font-semibold tracking-widest text-brown-500">404</p>
        <h1 className="font-head text-[color:var(--heading)] text-3xl">{t.title}</h1>
        <p className="text-brown-600">{t.body}</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <Link href="/" className="inline-flex min-h-12 items-center rounded-xl bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900">{t.home}</Link>
          <Link href="/search" className="inline-flex min-h-12 items-center rounded-xl border-2 border-brown bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900">{t.search}</Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
