const isProd = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Same-origin framing only (the CMS phone preview iframes same-origin pages).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=()" },
  ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
  // No Content-Security-Policy yet: Next inline scripts need per-request nonces. Documented follow-up in docs/seo.md.
];

/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  poweredByHeader: false, // do not advertise the framework
  devIndicators: false, // development only: the round "N" badge sat on top of the phone bottom navigation; error overlays still show
  // CommonJS packages that must be loaded by Node natively instead of being bundled (web-push default-export interop).
  serverExternalPackages: ["web-push"],
  // No remote image hosts are used (media is served locally / via /media); an empty list means next/image only optimises local files.
  images: { remotePatterns: [] },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};
