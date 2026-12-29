import type { Viewport } from "next";
import { SiteHeader } from "@/components/site/site-header";
import { SiteFooter } from "@/components/site/site-footer";
import { getMessages } from "@/i18n/server";
import { getAppSettings } from "@/lib/content/settings";

// "cover" lets the bottom navigation colour the area around the iPhone home indicator; the side padding below keeps content
// clear of the notch when the phone is turned sideways.
export const viewport: Viewport = { viewportFit: "cover" };

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [{ t, locale }, settings] = await Promise.all([getMessages(), getAppSettings()]);
  const banner = (settings.maintenanceBanner[locale] || settings.maintenanceBanner.ml || settings.maintenanceBanner.en).trim();
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brown focus:px-4 focus:py-2 focus:text-amber-soft">
        {t.skipToContent}
      </a>
      {banner && (
        <div role="status" className="bg-amber-pale px-4 py-2 text-center text-sm font-semibold text-brown">{banner}</div>
      )}
      <SiteHeader />
      <main id="main" className="mx-auto max-w-[1240px] px-4 pt-4 sm:px-8 sm:pt-8">{children}</main>
      <SiteFooter />
    </>
  );
}
