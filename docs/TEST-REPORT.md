# Test & QA report (Step 9)

Environment: Windows 11, Node 24, local embedded PostgreSQL 16 (UTF-8), production build (`next build` + `next start`), one Chromium-based embedded browser.
Run: `set -a && . ./.env && set +a && npx vitest run` (needs `npm run db:up` + migrations + seed). Dev probes live in `scripts/check-*.mjs` and `scripts/crawl.mjs`.

## Automated results
| Check | Result |
|---|---|
| `tsc --noEmit` | clean |
| `eslint` | clean (0 warnings) |
| Vitest | **397 tests / 47 files pass** (unit + integration against the real DB) |
| Production build | passes; one harmless Edge-runtime warning from the `jose` library (Auth.js in middleware) |
| Page crawl (all links reachable from home + seeds) | 70 pages, 0 non-200, no `undefined`/`NaN` leakage |
| Asset check (scripts, CSS, fonts, icons, manifest on 10 pages) | 46 assets, 0 failing |
| Mobile 375 px (iframe layout probe) | all 41 public pages incl. 404 fit without horizontal scroll (one overflow on `/sign-in` found and fixed) |
| axe-core WCAG 2.1 A/AA | 0 violations on 20 public pages; colour contrast 0 violations in light, sepia and dark reading themes; 12 contrast checks on gradient hero text flagged "needs manual review" |
| Security probes (`scripts/check-security.mjs`) | 23/23 pass (see below) |
| Independent code/security review (read-only agent) | 0 Critical / 0 High; 5 Medium + 8 Low found → all fixed (`docs/SECURITY-REVIEW.md`); no-CSP documented as follow-up |

### Security probes (live server)
Security headers present (nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy; `X-Powered-By` removed after the probe caught it) · every `/admin/**` route and the audit CSV export redirect unauthenticated users to the CMS login · media upload and library-progress endpoints reject cross-origin and unauthenticated requests · push subscriptions reject `http://` and non-push-service hosts (SSRF allow-list) · cron routes reject bad tokens · `?next=` open-redirect payloads (`//host`, `/\host`, absolute URL, `javascript:`) are ignored · share-card refuses quotations that are not in the article · repeated wrong logins trigger `RATE_LIMITED`.

## Manual / browser checks performed
- Search acceptance (running app): Manglish/Malayalam/Arabic spellings of Khalid, Uthman, Umar all resolve (<150 ms); year-range query; unpublished content never returned.
- CMS workflow in the browser as Content Editor → Publisher → Scholarly Reviewer: draft saved with versions, submit for review, Publish disabled with *"Content must be approved by a reviewer first."*, approval blocked without sources, role-restricted pages redirect with `denied=1`, 12 CMS pages render.
- Reader: history + progress recorded, text highlight saved with block id/offsets and painted, bookmark/rating persisted, Library tabs.
- Rendering: Malayalam (conjuncts, chillus, pre-base vowels), Arabic RTL with diacritics, dark theme; browser-canvas Malayalam shaping verified (the server image renderer did **not** shape Malayalam correctly → made Latin-only).
- Auth: sign-up validation, sign-in, CMS 2FA enrolment + recovery codes + fresh-code login.

## Bugs found by QA in this step (all fixed)
`/sign-in` overflow at 375 px · no branded 404/error/loading pages (added: `not-found`, `(site)/error`, CMS `error`, `global-error`, `(site)/loading`) · `X-Powered-By` header · everything in `docs/SECURITY-REVIEW.md`.

## Earlier QA catches (steps 5–8, for the record)
WIN1252 database could not store Malayalam · missing middleware secret caused an admin login loop · stale header after sign-in · login limiter counted successful logins · web-push default-import would silently fail every push · server share-card mangled Malayalam vowel signs · duplicate/false notices on Settings.

## NOT verified — be aware
- **Service worker / offline reading / Background Sync / offline audio**: the embedded browser cannot register *any* service worker (a control SW failed identically). Code + unit tests only. Manual script: `docs/offline.md`.
- **Real push delivery** (FCM/Mozilla/Apple): tested with a fake sender only. Manual script: `docs/push.md`.
- **Other browsers/devices** (Safari/iOS, Firefox, real Android, TalkBack/VoiceOver) and a screen-reader audit: not done.
- **Performance on a real 4G device / Lighthouse**: not measured (server-side only: 30–85 ms responses, 37–99 KB HTML).
- **CMS on phone widths**: not probed (the CMS shell collapses its sidebar below 768 px; layout unverified).
- **Sign in with Google/Apple, SMS OTP, SMTP, payment gateway**: no credentials, so not exercised.
- Browser-side share-as-image handler (validate → canvas → Web Share) not run end to end.
- Load/scalability (NFR-07) not tested; rate limiting is per-process in memory.
- No Content-Security-Policy yet (needs nonces).
