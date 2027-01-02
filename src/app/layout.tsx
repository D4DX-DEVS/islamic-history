import type { Metadata, Viewport } from "next";
import { Amiri, Anek_Malayalam, Inter, Noto_Serif_Malayalam } from "next/font/google";
import { getLocale } from "@/i18n/server";
import { Toaster } from "@/components/ui/toaster";
import { AuthNotice } from "@/components/ui/auth-notice";
import { NavigationNudge } from "@/components/site/navigation-nudge";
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

// Development only. A production build opened earlier on the same address (localhost:3000) leaves its service worker in the
// browser, where it keeps answering for the dev server with old pages. Remove it and its caches before the page starts, then
// reload once. Content the user downloaded for offline reading ("ih-saved-*") is kept.
const REMOVE_OLD_WORKER = `(async function(){try{
if(!("serviceWorker" in navigator))return;
var regs=await navigator.serviceWorker.getRegistrations();if(!regs.length)return;
var gone=await Promise.all(regs.map(function(r){return r.unregister()}));
var names=await caches.keys();await Promise.all(names.filter(function(n){return n.indexOf("ih-")===0&&n.indexOf("ih-saved")!==0}).map(function(n){return caches.delete(n)}));
if(navigator.serviceWorker.controller&&gone.some(Boolean))location.reload();
}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${head.variable} ${body.variable} ${arabic.variable} ${ui.variable}`}>
      <body>
        {process.env.NODE_ENV === "development" && <script dangerouslySetInnerHTML={{ __html: REMOVE_OLD_WORKER }} />}
        {children}
        <Toaster />
        <AuthNotice />
        <SwRegister locale={locale} />
        <NavigationNudge />
      </body>
    </html>
  );
}
