import type { Metadata } from "next";
import Link from "next/link";
import { OfflineList } from "@/components/offline/offline-list";
import { S } from "@/i18n/strings-offline";

// Static and bilingual on purpose: it is precached by the service worker and must not depend on cookies or the database.
export const dynamic = "force-static";
export const metadata: Metadata = { title: "Offline", robots: { index: false } };

export default function OfflinePage() {
  return (
    <main id="main" className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-head text-3xl">{S.ml.offlinePageTitle}</h1>
      <p className="mt-1 text-lg">{S.en.offlinePageTitle}</p>
      <p className="mt-4 leading-8">{S.ml.offlinePageBody}</p>
      <p className="leading-8 text-brown-600">{S.en.offlinePageBody}</p>
      <OfflineList />
      <p className="mt-8"><Link href="/" className="inline-flex min-h-12 items-center rounded-xl border-2 border-brown px-5 font-bold text-brown">{S.ml.retry} · {S.en.retry}</Link></p>
    </main>
  );
}
