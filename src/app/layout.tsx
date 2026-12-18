import type { Metadata, Viewport } from "next";
import { Amiri, Anek_Malayalam, Inter, Noto_Serif_Malayalam } from "next/font/google";
import { getLocale } from "@/i18n/server";
import { Toaster } from "@/components/ui/toaster";
import { AuthNotice } from "@/components/ui/auth-notice";
import { SwRegister } from "@/components/offline/sw-register";
import "./globals.css";

const head = Anek_Malayalam({ subsets: ["malayalam", "latin"], variable: "--font-head", display: "swap" });
const body = Noto_Serif_Malayalam({ subsets: ["malayalam", "latin"], variable: "--font-body", display: "swap" });
// Arabic appears only in a few places (Arabic names, verses), so it is not preloaded on every page; the same font still
// loads wherever Arabic text is shown.
const arabic = Amiri({ subsets: ["arabic", "latin"], weight: ["400", "700"], variable: "--font-ar", display: "swap", preload: false });
const ui = Inter({ subsets: ["latin"], variable: "--font-ui", display: "swap" });

export const metadata: Metadata = {
  title: { default: "ഇസ്‌ലാമിക ചരിത്രം · Islamic History", template: "%s · ഇസ്‌ലാമിക ചരിത്രം" },
  description: "ഉറവിടങ്ങൾ ഉദ്ധരിച്ച, പണ്ഡിതർ പരിശോധിച്ച ഇസ്‌ലാമിക ചരിത്രം മലയാളത്തിൽ.",
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }], apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#3A2214", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${head.variable} ${body.variable} ${arabic.variable} ${ui.variable}`}>
      <body>
        {children}
        <Toaster />
        <AuthNotice />
        <SwRegister locale={locale} />
      </body>
    </html>
  );
}
