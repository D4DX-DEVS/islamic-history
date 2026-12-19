import { getMessages } from "@/i18n/server";
import { getAppSettings } from "@/lib/content/settings";

// Layout for the sign-in page: no site header or footer, so the sign-in screen is one focused view (the page itself
// has "Back to home" and the language switch). The maintenance banner still shows. Route groups do not change paths.
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const [{ t, locale }, settings] = await Promise.all([getMessages(), getAppSettings()]);
  const banner = (settings.maintenanceBanner[locale] || settings.maintenanceBanner.ml || settings.maintenanceBanner.en).trim();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brown focus:px-4 focus:py-2 focus:text-cream">
        {t.skipToContent}
      </a>
      {banner && (
        <div role="status" className="bg-amber-pale px-4 py-2 text-center text-sm font-semibold text-brown">{banner}</div>
      )}
      <main id="main" className="mx-auto max-w-[1240px] px-4 py-4 sm:px-8 lg:py-3">{children}</main>
    </>
  );
}
