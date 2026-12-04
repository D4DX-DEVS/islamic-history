# STEP 1 — Requirement Analysis

Inputs reviewed: FRD v0.2 (all 19 pages; the PDF is phone photos, read page by page) and the Claude design prototype (all 18 boards; HTML source read). Full per-ID checklist: [FRD-COVERAGE.md](FRD-COVERAGE.md).

## 1. What the design contains (18 boards)

| Board | Design file | What it shows |
|---|---|---|
| Onboarding | Onboarding | 4 steps; Skip; last step = Continue as guest / Google / Phone OTP (no Apple button) |
| Home | Main | Hero + search, featured eras, Daily Story, paths, quick access, footer |
| Explore (ചരിത്ര ശേഖരം) | Explore | Eras, dynasties, people directory, events, timeline entry, glossary entry |
| Search | Search | Query box, type chips, era + article-length filters, grouped results, recent/popular |
| Article reader | Article | ToC, 4 numbered sections, quiz, sources, 6 reader controls |
| Timeline | Timeline | Filtered scroll timeline → event page |
| My Library | Library | Bookmarks, reading lists ("വെള്ളിയാഴ്ച ഖുത്ബ കുറിപ്പുകൾ"), quiz progress |
| Era page | Era | Seerah: articles, people, events, timeline/map link |
| Person | Person | Umar ibn al-Khattab: bio, related, teachers/students/family tree |
| Event | Event | Battle of Badr |
| Maps | Maps | Map list + pins |
| Learning paths | Paths | "30 days of Seerah", badges |
| Hijri calendar | Calendar | Month grid, marked dates |
| Donate | Donate | Sadaqah Jariyah, amount, one-time/monthly |
| Account & settings | Settings | Profile, language/reading, notifications, storage, Hijri adjust, more |
| About | About | Sources, review method, disputes, panel (TBC), contact form |
| CMS · Dashboard | Admin | Stats, 7-column workflow board, error reports, no-result searches, most-read |
| CMS · Editor | AdminEditor | ml/en tabs, toolbar, status stepper, Publish gate, reviewer comments, version history |

Shared chrome: pill nav (Home · Explore · Search · My Library), ml/EN switch, profile icon → Settings, wavy dark footer ("Powered by D4DX Innovations").
Tokens: cream `#FDF3DF`, card `#FFF9EC`, line `#EBD3A6`, brown `#3A2214`, amber `#E59A33`; Anek Malayalam (headings), Noto Serif Malayalam (body), Amiri (Arabic), Inter (UI). Radius 12–28px.

## 2. Sitemap (proposed routes)

**Public** `/` Home · `/welcome` onboarding · `/explore` · `/eras/[slug]` · `/eras/[slug]/topics/[slug]` · `/articles` (list) · `/articles/[slug]` · `/people` · `/people/[slug]` · `/events` · `/events/[slug]` · `/places` · `/places/[slug]` · `/dynasties/[slug]` · `/timeline` · `/maps` · `/maps/[slug]` · `/search` · `/glossary` · `/glossary/[slug]` · `/paths` · `/paths/[slug]` · `/quizzes/[slug]` · `/on-this-day` · `/calendar` · `/donate` · `/about` · `/contact` · `/privacy`
**Account** `/library` (tabs: bookmarks, history, lists, highlights & notes, downloads, quiz progress) · `/settings` · `/profile` · `/sign-in` · `/sign-up`
**CMS** `/admin` dashboard · `/admin/articles` (+ `/[id]` editor, review) · `/admin/eras` · `/admin/topics` · `/admin/people` · `/admin/events` · `/admin/places` · `/admin/dynasties` · `/admin/references` · `/admin/glossary` · `/admin/media` · `/admin/quizzes` · `/admin/paths` · `/admin/timeline` · `/admin/map-markers` · `/admin/notifications` · `/admin/banners` · `/admin/reports` (error reports) · `/admin/users` · `/admin/audit` · `/admin/settings` · `/admin/analytics` · `/admin/login` (+2FA)

## 3. Phase split (FRD §10 vs. your §12)

- **MVP (Phase 1):** FR-01–16, 19–22, 24–26, 35–37, 41–45, 55, 57–58, 63–64, 66–70, 71–73, 75–78, 82–87, 89–95, 97–100, 102–111, 113; NFR all.
- **Phase 2:** FR-17, 27–28, 30–32, 34, 38, 40, 47–51, 56, 59, 60–62, 65, 79–81, 88, 96, 101, 112.
- **Phase 3:** FR-23, 29, 33, 39, 46, 52–54, 74.
- **Unassigned by the FRD:** FR-18 (short/detailed article, *Could*), FR-17, FR-29, FR-88 and FR-112 are not named in the release plan; I placed them as shown above and you can move them.

## 4. Conflicts and gaps found (not silently decided)

1. **FRD contradicts itself on phases (needs your decision).** These are rated *Must* but the Release Plan puts them in Phase 2: FR-07 "On this day" on Home and FR-60; FR-30/FR-32 maps and pins; FR-47–50 learning paths, quizzes, progress; FR-96 CMS quizzes/paths; and the design's Home, Article end and Library already show them. My recommendation: build **minimal** versions in the MVP (On-this-day card from event dates; one map with pins; paths + MCQ/true-false quizzes), full versions in Phase 2.
2. **Navigation labels.** FRD NAV-01 says Malayalam labels; design nav is English-only (Home/Explore/Search/My Library). I will show Malayalam labels (ഹോം, ചരിത്ര ശേഖരം, തിരയുക, എന്റെ ലൈബ്രറി) with English as secondary/translation.
3. **Quiz types.** Your brief lists MCQ + true/false. FRD FR-48 (*Must*) also requires match-the-pairs and put-events-in-order. I will include all four.
4. **Statuses.** Your brief lists 6; FRD FR-89 and the design have 7 (adds **Archived**). I will keep 7.
5. **Missing from your brief, present in FRD:** bulk import (FR-88), Apple sign-in, guest→account merge (FR-04), phone-OTP, share-as-image-card (FR-57), error reporting by selected text (FR-75), rating, topic suggestions, donations, audit log, data-saver mode, account deletion (FR-06).
6. **Design gaps (no screen exists; I will extend the same design language, and flag each as "extrapolated"):** Topic list, Biography directory, Glossary, Place page, quiz player, flashcards, family-tree view, highlights/notes UI, error-report dialog, share card, downloads/storage manager, 2FA/CMS login, and all CMS screens except Dashboard and Article editor (every CMS sidebar link except Articles points back to the Dashboard).
7. **Platform.** FRD describes Android/iOS apps; this build is a responsive web app. Push, background audio and offline are therefore PWA/Web-based (Service Worker, Web Push, Media Session) with browser limits (iOS push needs an installed PWA).
8. **Existing work vs your stack.** In the previous turn I scaffolded Next 15 + Prisma + Postgres with a custom session approach and bilingual columns on `Article`. Your brief specifies Auth.js, shadcn/ui, React Hook Form, TanStack Table and an `ArticleTranslation` model. Plan: **adopt your stack** — Auth.js (Google, Apple, Credentials for admin + 2FA, custom phone-OTP provider) and replace the `Article` bilingual columns with `ArticleTranslation`, plus the models you list (`TimelineItem`, `MapMarker`, `ArticleReview`, `Answer`, `LearningPathItem`). Nothing is built on the current schema yet, so there is no rework cost. The workflow state machine and its tests carry over.
9. **Donations (FR-79–81).** UPI/cards/net-banking implies an Indian gateway (e.g. Razorpay) — needs an account; iOS rules apply only if a native iOS app ships. Open question #5 (free vs paid) is undecided.
10. **Content.** Scholar panel, reference books, licensed maps/images/audio and article counts are all unknown (FRD Q2–4, Q7). I will seed only clearly marked **DEMO** content with no invented Quran/Hadith citations — demo articles will carry "sample text, not verified" labels and no fabricated references.
11. **Prototype oddity.** The Article design shows a "Reviewed by" label from sample data; real data will come only from an actual reviewer approval record.

## 5. Open questions carried from FRD §12.2 (unchanged, not invented)
Standalone app vs inside Hisaabi · review-panel members and turnaround · main reference books and permissions · articles per era per phase · free vs paid · English = full translation or interface only · existing licensed maps/images/audio · ads (FRD recommends none).

## 6. External dependencies needing your credentials (will be left "not configured" until provided)
Google OAuth · Apple Sign-In (Apple Developer account) · SMS/OTP gateway · S3-compatible storage · SMTP · Web Push VAPID keys (can be generated locally) · payment gateway · production Postgres · domain/HTTPS.

## 7. Roadmap (your Steps 2–10)

| Step | Output | Checked by |
|---|---|---|
| 2 Setup | Next.js + Tailwind + shadcn/ui, fonts, ESLint/Prettier, env, base layout (reuses current scaffold) | `npm run dev/build/lint` |
| 3 Design system | Header, footer, nav, cards, forms, dialogs, toasts, tables, states | Visual compare vs prototype at 3 widths |
| 4 Public UI | 16 page groups, layouts first, then wired | Click-through of every link |
| 5 DB/backend | Revised Prisma schema, migrations, DEMO seed, server actions, Zod | Prisma migrate + seed; unit tests |
| 6 Auth | Guest, email, Google/Apple (if keys), OTP, admin 2FA, RBAC | Role matrix tests |
| 7 CMS | Dashboard, CRUD, media, workflow, audit | FR-89–100 acceptance cases |
| 8 Advanced | Audio, timeline, maps, search, quizzes, bookmarks, offline… | Per FR ID |
| 9 QA | Full test pass, a11y, perf | Report in FRD-COVERAGE |
| 10 Deploy | Docs, migrations, backups | Staging build |

**Acceptance cases already specified by the FRD (will become automated tests):** FR-42 "khalid" finds ഖാലിദുബ്നുൽ വലീദ് in <1 s; FR-37 audio plays offline; FR-90 publish from In Review is blocked with "Content must be approved by a reviewer first."; FR-60 on 12 Rabi al-Awwal shows matching events with sources.

## 8. Decisions (approved by product owner)
- **2026-12-01:** Step 1 approved. Must-rated FRD items that the release plan lists in Phase 2 are pulled into the MVP as *minimal* versions: On-this-day (FR-07/60), one map with event pins (FR-30/32), learning paths + all four quiz types + progress (FR-47–50, FR-96). Full versions (map routes/borders, badges, streaks, calendar extras, analytics) stay Phase 2.
- Stack: adopt the brief's stack (Auth.js, shadcn/ui, React Hook Form, TanStack Table, Zod).
