# Architecture (proposed — no prior stack existed in the repo)

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 15 App Router, React 19, TypeScript | One codebase for user app, CMS and REST API; SSR for fast first load (NFR-01) |
| Styling | Tailwind 3 + CSS variables | Design tokens from the Claude prototype (cream/brown/amber); light/sepia/dark via `data-theme` |
| DB | PostgreSQL 16 + Prisma 6 | FRD §7 relational model; FTS + `pg_trgm` for search |
| Local DB | `embedded-postgres` (`npm run db:up`) | Real Postgres, no Docker needed. Production: managed Postgres via `DATABASE_URL` |
| Auth | Server sessions (httpOnly cookie, DB-backed) · bcrypt · TOTP 2FA for CMS (`otplib`) | NFR-08 |
| Authorization | `AdminRole` enum + `lib/workflow.ts` state machine, enforced in every API route | FR-89..91 |
| Storage | S3-compatible (env), local `public/uploads` fallback | FR-94/95 |
| Maps | Leaflet + OpenStreetMap tiles, GeoJSON borders in DB | No API key required |
| Audio | HTML5 `<audio>` + Media Session API; offline via Service Worker + Cache Storage | FR-36/37 |
| Search | Normalised Malayalam/English/Manglish + alias table (`Person.alternateNames`) + `pg_trgm` | FR-41..43 |
| Hijri | `Intl.DateTimeFormat('en-u-ca-islamic-umalqura')` + admin adjustment setting | FR-60..62 |

## Layout
```
src/app/(site)/…     user app  (home, explore, era, article, search, timeline, library, …)
src/app/admin/…      CMS (separate layout, 2FA-gated)
src/app/api/…        REST routes
src/lib/…            db, auth, rbac, workflow, search, hijri, blocks
prisma/              schema.prisma, seed.ts (DEMO content, clearly labelled)
docs/                ARCHITECTURE, FRD-COVERAGE, INTEGRATIONS, API
```

## Article body format
`Json` array of blocks: `heading | paragraph | quran | hadith | quote | list | image | gallery | map | timeline | reference | entity`. Arabic blocks render `dir="rtl"` with Amiri. References link to `Reference` rows (kind QURAN/HADITH/BOOK; `disputed` flag labels weak reports per FRD §9).

## External integrations needing credentials (never invented)
Google/Apple sign-in, SMS gateway for OTP, S3 storage, SMTP, Web Push VAPID, payment gateway. Each is optional in `.env`; absent = feature shows "not configured". See `.env.example`.
