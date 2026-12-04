# SEO, share cards, feature flags, security headers

## What exists
- `src/app/sitemap.ts`: static pages + published, non-demo articles/people/events/places + published eras. Absolute URLs from `APP_URL`. `lastmod` only for articles (the only model with `updatedAt`; no invented dates). No hreflang: ml/en share one URL (language is a cookie).
- `src/app/robots.ts`: disallows /admin /api /library /settings /sign-in /sign-up, links the sitemap.
- `src/lib/seo.ts` (pure, tested): `buildMetadata` (canonical, OpenGraph, Twitter, `robots: noindex` for demo), JSON-LD builders (Article, Person, Event, Place, BreadcrumbList; no author/rating), `validateShareQuote`, `forCard`. `src/lib/seo-server.ts`: `baseUrl()`, `isDemoEntity()`.
- Metadata + JSON-LD wired into articles/people/events/places/eras `[slug]` pages. Demo content is `noindex` and left out of the sitemap.
- Share cards (FR-57), two parts because of a hard typography limit: **satori (next/og) has no Indic shaping**, so Malayalam pre-base vowel signs (e, ee, ai, o, oo, au) land after the wrong consonant ("ലഖേന" instead of "ലേഖന"). Therefore:
  - `GET /api/share-card?slug=&q=` (server PNG, 1080x1080) draws **Latin text only**: brand wordmark (no pre-base vowels, checked visually), the ENGLISH title (or "Islamic History" if there is none) and, optionally, an English excerpt. Any Malayalam-block character in `q` returns 422 `{error:"malayalam_client_render"}`. This is the OG/Twitter image for articles. Forged/overlong `q` still returns 400; 30 req/min/IP; cached 1 day.
  - `GET /api/share-card/validate?slug=&q=` returns `{ok:true, quote, title:{ml,en}, host}` only if the excerpt (<=300 chars, whitespace-normalised) occurs inside one text block of the published article; else 400/404/429.
  - `src/lib/share/canvas-card.ts` (client only) draws the same design on a canvas with the page's loaded web font (`--font-body`, Noto Serif Malayalam) so the browser shapes Malayalam correctly, and returns a PNG Blob. The reader selection toolbar does validate -> canvas -> `navigator.share({files})` or download. No code path sends Malayalam text to the server route.
  - Not verified in a real browser by me (canvas output and font loading); only `wrapText` and the endpoints are unit/integration tested. Manual test: select a Malayalam passage in an article, press Share as image, check that vowel signs (േ െ ൈ ോ) sit before the right consonant.
  - ZWNJ/ZWJ are stripped in the server card only (satori draws a stray bar).
- Feature flags: `getFlags()` (`src/lib/flags.ts`) and `GET /api/flags` (30 s cache). Unset = true. `featureMaps`: /maps, /maps/[slug] 404, links hidden in footer, home quick access, explore. `featureQuizzes`: /quizzes and /quizzes/[slug] 404. `featureDonations`: /donate 404, footer link hidden. `featureLeaderboard` / `featureOfflineDownloads` are exposed in the JSON only (other agents consume them).
- `maintenanceBanner` (ml/en from settings, falls back to the other language) shows above the header in the site layout.
- `next.config.mjs`: nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Frame-Options SAMEORIGIN, Permissions-Policy `camera=(), microphone=(self), geolocation=()`, HSTS in production only; `/sw.js` gets no-cache + `Service-Worker-Allowed: /`. `images.remotePatterns` is now empty: the app uses no `next/image` and no remote hosts; add specific https hosts only when needed.

## Manual tests
1. `curl localhost:3000/sitemap.xml` and `/robots.txt`.
2. View source of an article page: `<link rel=canonical>`, og:image pointing to `/api/share-card?slug=...`, two `application/ld+json` scripts; a demo article has `noindex`.
3. Open `/api/share-card?slug=<slug>&q=<text copied from the article>` (PNG) and with altered text (400).
4. Set `featureMaps=false` in AppSetting: /maps 404 and links vanish. Set `maintenanceBanner` `{ml,en}`: banner shows.
5. `curl -I localhost:3000/` shows the security headers.

Tests: `src/lib/seo.test.ts` (unit, flags defaults), `src/app/seo-routes.integration.test.ts` (sitemap, robots, flags, share-card, needs local DB). Set `SHARE_CARD_OUT=file.png` to dump the rendered card.

## Limits / follow-ups
- Not verified in a running Next server (no build/dev allowed): headers, metadata output and page guards are type-checked only; route handlers were exercised directly in vitest.
- Share-card fonts are read from `node_modules` via `process.cwd()`; with `output: standalone` add `outputFileTracingIncludes` for the woff files.
- Rate limit is per instance (in-memory).
- Recommended follow-up: Content-Security-Policy with per-request nonces (needs middleware; Next inline scripts break a static CSP).
- Header nav links to quizzes (and any other flag-gated links in `site-header`) are not mine; hide them there when `featureQuizzes` is off.
