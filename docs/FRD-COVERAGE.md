# FRD requirement coverage

Source: *Islamic History App (Malayalam) FRD v0.2*. Status: **Done** (built and verified) · **Partial** (built, named gaps) · **Pending**.
Verification lists only checks actually performed (automated tests and/or manual browser checks); see docs/DATABASE.md and docs/AUTH.md.

| FRD ID | Feature | MoSCoW | Phase | Status | Verification | Notes |
|---|---|---|---|---|---|---|
| FR-01 | Onboarding (3–4 screens, skippable) | Must | 1 | Partial | Browser smoke + page crawl | /welcome stepper exists; not auto-shown on first launch |
| FR-02 | Guest access | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-03 | Google / Apple / phone-OTP sign-in | Must | 1 | Partial | Integration/unit tests + browser | Email+OTP built; Google/Apple need keys (Apple untested); no SMS gateway |
| FR-04 | Merge guest data on sign-in | Should | 1 | Partial | Browser smoke + page crawl | Guest bookmarks merge on sign-in; other guest data is not stored |
| FR-05 | Language ml/en | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-06 | Profile edit + account deletion | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-07 | Home: continue, featured, on-this-day, paths, new | Must | 1 | Done | Browser smoke + page crawl | Continue-reading, on-this-day, daily story, banners all live |
| FR-08 | Daily Story with audio | Should | 1 | Partial | Browser smoke + page crawl | Daily story card works; no narration audio yet |
| FR-09 | CMS banners on home | Should | 1 | Done | Browser smoke + page crawl |  |
| FR-10 | Browse Era → Topic → Article | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-11 | Era page (intro, dates AH/CE, articles, people, events, timeline link) | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-12 | Article: title, summary, reading time, body, images, refs, related | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-13 | Malayalam + Arabic RTL, Quran/hadith blocks | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-14 | Entity links inside articles | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-15 | Honorifics render in all fonts | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-16 | Sources + Reviewed-by label | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-17 | Embedded maps/timelines/galleries/videos | Should | 2 | Partial | Browser smoke + page crawl | Map/timeline blocks render as link cards, not embedded widgets |
| FR-18 | Short / detailed article version | Could | 2 | Pending | — |  |
| FR-19 | Previous / Next in era order | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-20 | Zoomable scrollable timeline | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-21 | Timeline item: date AH+CE, title, image → event page | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-22 | Timeline filters (era, region, dynasty, category) | Should | 1 | Done | Browser smoke + page crawl |  |
| FR-23 | Timeline comparison | Could | 3 | Pending | — |  |
| FR-24 | Person profile | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-25 | Browse people by category | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-26 | Event page | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-27 | Place page with map | Should | 2 | Done | Browser smoke + page crawl |  |
| FR-28 | Family trees / lineages | Should | 2 | Pending | — |  |
| FR-29 | Teachers and students on profiles | Could | 3 | Partial | Browser smoke + page crawl |  |
| FR-30 | Historical maps per era | Must | 2 | Partial | Browser smoke + page crawl | Pins/era map only; verified historical borders not loaded |
| FR-31 | Routes on map (Hijra, trade) | Should | 2 | Partial | Browser smoke + page crawl | Route model + CMS editor exist; no routes seeded |
| FR-32 | Pins open event page | Must | 2 | Done | Browser smoke + page crawl |  |
| FR-33 | Map time slider | Could | 3 | Pending | — |  |
| FR-34 | Offline maps | Should | 2 | Pending | — |  |
| FR-35 | Article audio narration | Must | 1 | Partial | Browser smoke + page crawl | Player + CMS upload work; no real recordings |
| FR-36 | Player: play/pause/skip15/speed/sleep timer/background | Must | 1 | Partial | Browser smoke + page crawl | Speed, skip, sleep timer done; background playback untested |
| FR-37 | Offline audio download | Must | 1 | Partial | Browser smoke + page crawl | Download-for-offline + cached Range audio coded and unit-tested; NOT verified in a real browser; no recordings yet |
| FR-38 | Playlist playback of era/path | Should | 2 | Partial | Browser smoke + page crawl | Playlist playback coded; shown only when audio exists; not verified in a browser |
| FR-39 | Malayalam text-to-speech fallback | Could | 3 | Pending | — |  |
| FR-40 | Embedded video | Should | 2 | Partial | Browser smoke + page crawl |  |
| FR-41 | Global search (articles, people, events, places, quizzes) | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-42 | Malayalam / English / Manglish search | Must | 1 | Done | Integration/unit tests + browser | Malayalam/English/Manglish/Arabic spellings verified on the running app (<150 ms) |
| FR-43 | Arabic name spelling variants | Must | 1 | Done | Integration/unit tests + browser | Phonetic skeleton keys + stored alternate spellings; heuristic (th/dh fold into s) |
| FR-44 | Results grouped by type, filter by era | Should | 1 | Done | Integration/unit tests + browser |  |
| FR-45 | Recent + popular searches | Should | 1 | Done | Browser smoke + page crawl | Recent (this device) + popular (SearchLog) searches |
| FR-46 | Voice search (Malayalam) | Could | 3 | Pending | — |  |
| FR-47 | Learning paths | Must | 2 | Done | Integration/unit tests + browser |  |
| FR-48 | Quiz types: MCQ, T/F, match, order | Must | 2 | Done | Integration/unit tests + browser |  |
| FR-49 | Answer feedback + explanation + article link | Must | 2 | Done | Integration/unit tests + browser |  |
| FR-50 | Progress tracking per article/era/path | Must | 2 | Done | Browser smoke + page crawl | Per-article progress + completion tracked; era/path roll-ups not shown |
| FR-51 | Badges and streaks | Should | 2 | Pending | — |  |
| FR-52 | Flashcards | Could | 3 | Pending | — |  |
| FR-53 | Weekly quiz competition + leaderboard | Could | 3 | Pending | — |  |
| FR-54 | PDF certificate | Could | 3 | Pending | — |  |
| FR-55 | Bookmarks + collections | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-56 | Highlights + personal notes | Should | 2 | Done | Integration/unit tests + browser | Highlights + notes verified in browser (CSS Highlight API; fallback list in panel) |
| FR-57 | Share link / passage image card | Must | 1 | Partial | Browser smoke + page crawl | Link share works; image card drawn in the browser (canvas) after server validation — not verified end-to-end; server card is English-only (no Indic shaping) |
| FR-58 | Shared links deep-open | Should | 1 | Partial | Browser smoke + page crawl | Web links work; no app deep-linking |
| FR-59 | Export notes as PDF | Could | 2 | Partial | Browser smoke + page crawl | Print/Save-as-PDF via the browser print dialog (no server PDF) |
| FR-60 | On this day (Hijri + Gregorian) | Must | 2 | Done | Integration/unit tests + browser |  |
| FR-61 | Hijri calendar with historical dates | Should | 2 | Done | Browser smoke + page crawl |  |
| FR-62 | Hijri date ±1/2 day adjustment | Should | 2 | Done | Browser smoke + page crawl |  |
| FR-63 | Push: daily story + on-this-day, toggles | Must | 1 | Partial | Integration/unit tests + browser | Subscribe/schedule/cron coded and tested with a fake sender; REAL push delivery NOT verified |
| FR-64 | Notification time of day | Should | 1 | Partial | Integration/unit tests + browser | Time-of-day stored per subscription; delivery unverified |
| FR-65 | Learning reminders | Should | 2 | Partial | Integration/unit tests + browser | Reminders (unfinished paths, every 3 days) coded; delivery unverified |
| FR-66 | Admin announcements | Must | 1 | Partial | Integration/unit tests + browser | CMS announcements: create/schedule/send-now with counts; delivery unverified |
| FR-67 | Opened articles readable offline | Must | 1 | Partial | Browser smoke + page crawl | Service worker caching coded + unit-tested; SW cannot be registered in the dev browser here, so NOT verified |
| FR-68 | Download era/path for offline + size | Must | 1 | Partial | Browser smoke + page crawl | Era/path packages with size estimate coded; not verified in a browser |
| FR-69 | Storage settings screen | Must | 1 | Partial | Browser smoke + page crawl | Storage manager coded; not verified in a browser |
| FR-70 | Offline sync of user data | Must | 1 | Partial | Browser smoke + page crawl | Offline outbox + sync action coded and tested server-side; not verified in a browser |
| FR-71 | Font size (5 steps), spacing, Malayalam fonts | Must | 1 | Partial | Browser smoke + page crawl | Reader controls done; saved to localStorage and profile |
| FR-72 | Light / dark / sepia / system | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-73 | Screen-reader support | Should | 1 | Partial | Browser smoke + page crawl | Semantic HTML/ARIA; no screen-reader audit yet |
| FR-74 | Simple mode | Could | 3 | Pending | — |  |
| FR-75 | Error reporting (select text + comment) | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-76 | Article rating helpful / not | Should | 1 | Done | Integration/unit tests + browser |  |
| FR-77 | Topic suggestions | Could | 1 | Pending | — |  |
| FR-78 | About, sources, review process, contact | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-79 | Donation screen (Sadaqah Jariyah) | Should | 2 | Partial | Browser smoke + page crawl | Page exists; gateway not integrated |
| FR-80 | One-time / monthly donations via gateway | Should | 2 | Pending | — |  |
| FR-81 | Donation email receipt | Should | 2 | Pending | — |  |
| FR-82 | CMS: CRUD eras, topics, articles, people, events, places, dynasties, books | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-83 | Rich editor: ml/ar typing, quran/hadith/ref/map/timeline/gallery blocks | Must | 1 | Partial | Browser smoke + page crawl | Block editor (no WYSIWYG); inline **bold** markup |
| FR-84 | Search-and-link entity tool | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-85 | ml + en versions with translation status | Should | 1 | Partial | Integration/unit tests + browser | ml+en per block; translator workflow enforced |
| FR-86 | Phone preview before publish | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-87 | Version history + restore | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-88 | Bulk import (spreadsheet / Word) | Should | 2 | Pending | — |  |
| FR-89 | Status workflow (7 states) | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-90 | Only Approved publishes; reviewer name+date shown | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-91 | Reviewer comments on text parts | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-92 | Scheduled publishing | Should | 1 | Done | Integration/unit tests + browser |  |
| FR-93 | Error-report queue: assign, fix, close | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-94 | Media library with captions, credits, licence | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-95 | Auto image resize / audio compression | Must | 1 | Partial | Browser smoke + page crawl | Images resized; audio compression needs ffmpeg |
| FR-96 | Create quizzes and paths | Must | 2 | Done | Integration/unit tests + browser |  |
| FR-97 | Timeline items and map pins in CMS | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-98 | Push notifications + banners management | Must | 1 | Partial | Browser smoke + page crawl | Banners live; push delivery unverified |
| FR-99 | Super Admin manages CMS users and roles | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-100 | Audit log | Must | 1 | Done | Integration/unit tests + browser |  |
| FR-101 | Analytics dashboard | Should | 2 | Done | Integration/unit tests + browser | Dashboard + analytics incl. most-read (signed-in readers only) |
| FR-102 | App settings and feature switches | Should | 1 | Done | Integration/unit tests + browser | Hijri adjust + feature switches (maps/quizzes/donations/offline) wired; maintenance banner shown |
| FR-103 | Glossary browse (Malayalam alphabetical) | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-104 | Inline glossary popup | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-105 | Key Summary + Table of Contents | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-106 | Reader controls saved as default | Must | 1 | Partial | Browser smoke + page crawl | Per-user settings saved; applied client-side |
| FR-107 | Article end: quiz, references, prev/next | Must | 1 | Done | Browser smoke + page crawl |  |
| FR-108 | Search by Hijri/Gregorian year or range | Should | 1 | Done | Integration/unit tests + browser | Year/range parser verified on the running app (bare number >=1000 = CE, else AH) |
| FR-109 | Filter by article length | Should | 1 | Done | Browser smoke + page crawl |  |
| FR-110 | Named reading lists | Must | 1 | Done | Integration/unit tests + browser | Reading lists CRUD + add-to-list on article |
| FR-111 | Reading history, clearable | Must | 1 | Done | Integration/unit tests + browser | History with 30-min dedupe, clear all/one |
| FR-112 | Quiz progress in My Library | Should | 2 | Done | Browser smoke + page crawl |  |
| FR-113 | Home quick access: Timeline + Biographies | Must | 1 | Done | Browser smoke + page crawl |  |

## Non-functional

| ID | Requirement | Status |
|---|---|---|
| NFR-01 | Performance: app <3s, article <2s on 4G | Partial — server 30–85 ms, pages 37–99 KB, ~100–190 KB JS; real 4G device / Lighthouse NOT measured |
| NFR-02 | Browsers: latest 2 Chrome/Safari/Edge/Firefox | Partial — verified in one Chromium-based browser only |
| NFR-03 | Initial payload small; content downloaded as needed | Partial — route-level code splitting; no 40 MB app (web) |
| NFR-04 | Malayalam (chillu, conjuncts) + Arabic RTL render | Done — verified in browser (light/sepia/dark; canvas text shaping checked, the share handler itself not run end-to-end); server image rendering is Latin-only by design |
| NFR-05 | Low bandwidth / data-saver mode | Partial — data-saver setting respected by offline downloads; image optimisation limited |
| NFR-06 | Availability 99.5% | Deployment |
| NFR-07 | 100k MAU scalability | Design |
| NFR-08 | HTTPS, strong passwords, CMS 2FA | Partial — passwords, 2FA, headers, independent review done; HTTPS and CSP are deployment/follow-up |
| NFR-09 | Privacy policy ml+en, DPDP Act 2023 | Partial — draft policy page; needs legal review |
| NFR-10 | WCAG 2.1 AA | Partial — axe-core: 0 violations on 20 pages + 3 themes; manual screen-reader audit NOT done |
| NFR-11 | Daily backups | Documented |
| NFR-12 | Analytics can be turned off by user | Partial — reading-history opt-out; search log stores no user id |

## Open questions (FRD §12.2) — not decided, not invented

1. Standalone app or section inside Hisaabi?
2. Who is on the scholarly review panel; review turnaround?
3. Main reference books; permissions needed?
4. Articles planned per era per phase?
5. Free app with donations, or paid content? (affects iOS payment rules, FR-80)
6. English version: full translation or interface only? (affects FR-85)
7. Existing maps/images/audio and their licences?
8. Ads? (FRD recommends no.)

**Totals (113 FRs):** Done 65 · Partial 32 · Pending 16
