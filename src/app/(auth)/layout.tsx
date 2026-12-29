import { connection } from "next/server";
import { messages } from "@/i18n/messages";
import { getAppSettings } from "@/lib/content/settings";

// Layout for the sign-in and sign-up pages (both in English): no site header or footer, so the sign-in screen is one focused view (the page itself
// has "Back to home"). The maintenance banner still shows. Route groups do not change paths.
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  await connection(); // rendered per request, as before
  const t = messages.en;
  const settings = await getAppSettings();
  const banner = (settings.maintenanceBanner.en || settings.maintenanceBanner.ml).trim();
  return (
    <>
      <a href="#main" lang="en" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brown focus:px-4 focus:py-2 focus:text-amber-soft">
        {t.skipToContent}
      </a>
      {banner && (
        <div role="status" className="bg-amber-pale px-4 py-2 text-center text-sm font-semibold text-brown">{banner}</div>
      )}
      <main id="main" lang="en" className="mx-auto max-w-[1240px] px-4 py-4 sm:px-8 lg:py-3">{children}</main>
    </>
  );
}
