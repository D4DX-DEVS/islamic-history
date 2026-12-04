import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ഇസ്‌ലാമിക ചരിത്രം · Islamic History",
    short_name: "ഇസ്‌ലാമിക ചരിത്രം",
    description: "ഉറവിടങ്ങൾ ഉദ്ധരിച്ച, പണ്ഡിതർ പരിശോധിച്ച ഇസ്‌ലാമിക ചരിത്രം മലയാളത്തിൽ.",
    lang: "ml",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#3A2214",
    theme_color: "#3A2214",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
