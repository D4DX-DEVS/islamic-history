# Islamic History (ഇസ്‌ലാമിക ചരിത്രം) — project note

A Malayalam-first (English second) web app for Islamic history, plus a secure Admin CMS. Built from the FRD (113 requirements) and the Claude design prototype.
**Status: working application running locally; not deployed.** All history content is **DEMO sample text** (marked DEMO) — no verified history, no invented Quran/Hadith references, no reviewer names.

## 1. How to open it
```powershell
npm run db:up                 # local PostgreSQL (keep this terminal open)
npx prisma migrate deploy     # first time only
npm run db:seed               # first time only: demo content + 5 CMS logins
npm run dev                   # then open http://localhost:3000
```
- Public site: `http://localhost:3000` · CMS: `http://localhost:3000/admin/login`
- CMS logins (local demo): `admin|editor|translator|reviewer|publisher@local.test`, password = `SEED_SUPER_ADMIN_PASSWORD` in `.env`. First login forces setting up an authenticator app (2FA).
- Language switch (മലയാളം / EN) is in the header. The screenshots you sent were in English mode.

## 2. What is inside each public page
| Page | What you see / can do |
|---|---|
| **Home** `/` | Hero + search box; quick buttons (Timeline, People, Maps, Glossary, Hijri calendar). Cards: **Continue reading** (needs sign-in; shows your last unfinished article with progress), **On this day** (events for today's Hijri date, e.g. 17 Ramadan = Badr), **Today's featured article**, **Daily story**, featured eras, popular biographies, timeline preview, learning paths, recently published, CMS-managed banners, footer. |
| **Explore** `/explore` | All 15 eras, dynasties, people directory (filter by category: Prophets, Sahaba, Caliphs, Scholars, Kerala figures…), events, and entry cards for Timeline, Glossary, Maps. |
| **Era page** `/eras/seerah` | Cover, introduction, Hijri + Gregorian date range, topics, ordered articles, key people, key events, links to that era's timeline and map, download-for-offline button. |
| **Topic page** | Articles of one topic inside an era. |
| **Article list** `/articles` | All published articles, filter by era. |
| **Article reader** `/articles/…` | Title, summary, reading time, DEMO badge, **Key Summary**, **Table of contents**, Malayalam/English toggle, Arabic (right-to-left) Quran/Hadith blocks, linked people/events/places, glossary popups, sources list, "Reviewed by" (only from a real approval), previous/next, related items, end-of-article quiz. **Reading controls:** Light / Sepia / Dark, 5 font sizes, line spacing, 2 Malayalam fonts. **Actions:** share, bookmark, add to reading list, highlight, add note (select text → toolbar), helpful/not helpful, report an error, save for offline, audio player (speed, ±15 s, sleep timer) when narration exists. |
| **People** `/people`, `/people/…` | Directory by category; profile with Malayalam/Arabic/English names, alternate spellings, dates (Hijri + Gregorian), role, bio, family relations, teachers/students, related events/articles/places. |
| **Events** `/events/…` | Date (AH + CE), place, people involved, causes, outcome, significance, related articles. |
| **Places** `/places/…` | Description, history, small map, linked events and people. |
| **Timeline** `/timeline` | Scrollable timeline with Hijri + Gregorian dates, filters by era / type / region, each item opens its event page. |
| **Maps** `/maps`, `/maps/hijaz` | Interactive OpenStreetMap with pins (Makkah, Madinah, Badr) linking to event/place pages. Note: no historical borders until verified data exists. |
| **Search** `/search` | One box for articles, people, events, places, topics, glossary, quizzes. Works in **Malayalam, English, Manglish and Arabic** (khalid / kalid / ഖാലിദ് all find Khalid), spelling variants, **year search** ("1 AH to 11 AH", "1498"), filters (type, era, article length), recent searches, popular searches, "did you mean". |
| **Glossary** `/glossary` | Terms in Malayalam alphabetical order with Malayalam/Arabic/English and short definition. |
| **Dynasties** | Umayyad, Abbasid pages. |
| **Learning paths** `/paths…` | Ordered lessons (articles + quizzes), progress 0/N. |
| **Quizzes** `/quizzes/…` | Multiple choice, true/false, match-the-pairs, put-events-in-order; instant feedback, explanation, link to the article; score saved if signed in. |
| **Hijri calendar** `/calendar` | Month grid, marked historical dates, ±1/±2 day local adjustment. |
| **On this day** | Today's events (Hijri + Gregorian). |
| **My Library** `/library` | Tabs: Bookmarks, Reading history (clear), Reading lists, Highlights & notes (print/PDF export), Downloads, Quiz progress. |
| **Settings** `/settings` | Profile, language, reader defaults, Hijri adjustment, push-notification switches, offline storage manager, change password, delete account. |
| **Sign in / Sign up / Welcome** | Email + password, phone OTP, Google/Apple (disabled until keys are configured), guest mode, 4-step onboarding. |
| **Donate, About, Privacy, Contact** | Sadaqah Jariyah page (payment **not** connected), sources & review method, draft privacy policy, contact form (saved to the database). |
| **404 / error pages** | Branded, Malayalam + English. |

## 3. What is inside the Admin CMS (`/admin`)
Dashboard (stats, 7-column workflow board, pending reviews, recent activity, error reports, searches with no results, most-read) · Analytics · **Articles** (block editor with Malayalam + English side by side, Quran/Hadith/image/table/map/timeline blocks, entity linking, metadata, autosave, version history + restore, review comments, phone preview, workflow bar) · Eras, Topics, People, Events, Places, Dynasties, References & books, Glossary, Timeline items, Maps & markers · Quizzes · Learning paths · Media library (upload, image resize, captions/credits/licence) · Notifications (send/schedule push) · Home banners · Error reports queue · Users & roles · Audit log (CSV export) · Settings (Hijri adjustment, feature switches, maintenance banner).
**Workflow:** Draft → In Translation → In Review → Changes Requested / Approved → Published. Only a Scholarly Reviewer can approve (Super Admin cannot); a Publisher can publish only Approved content; approval requires at least one source.
**Roles:** Super Admin, Content Editor, Translator (English only), Scholarly Reviewer, Publisher.

## 4. Behind the scenes
Next.js 15 + TypeScript + Tailwind; PostgreSQL + Prisma (migrations + demo seed); Auth.js sessions; email/OTP/OAuth sign-in; mandatory 2FA for CMS; role-based access; audit log; offline/PWA code; web-push + scheduled jobs; SEO (sitemap, robots, metadata); security headers; independent security review (13 findings fixed).
**Quality:** 397 automated tests pass (incl. database integration tests), lint/typecheck/build clean, 23 live security probes pass, 70 pages crawled, all pages fit a phone screen, 0 accessibility violations on 20 pages (automated).

## 5. Not done / not verified
- **Not deployed** (no public link). Step 10 needs a host, managed PostgreSQL, domain/HTTPS.
- Real content, scholarly panel, licensed images/audio/maps: your content team (FRD open questions).
- Needs credentials: Google/Apple sign-in, SMS OTP, email (verification/password reset/receipts), S3 storage, payment gateway.
- **Not verified in a real browser:** offline reading (service worker), push-notification delivery, Safari/Firefox/Android/iOS, screen readers.
- Not built (Phase 3 / later): voice search, text-to-speech, flashcards, certificates, quiz competitions, timeline comparison, map time-slider, family-tree view, simple mode, bulk import. Donations and password reset also pending.
- Details: `docs/FRD-COVERAGE.md` (per requirement), `docs/TEST-REPORT.md`, `docs/SECURITY-REVIEW.md`.
