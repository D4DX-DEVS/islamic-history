# Database & backend (Step 5)

## Local setup
```powershell
npm install
npm run db:up                 # starts local PostgreSQL (embedded-postgres) on :5432 — keep this terminal open
npx prisma migrate deploy     # apply migrations (first run creates the schema)
npm run db:seed               # DEMO content + local CMS logins
```
`DATABASE_URL` (see `.env.example`) points at database **`islamic_history_utf8`**.
> **UTF-8 matters.** On Windows the embedded cluster defaults to WIN1252, which cannot store Malayalam/Arabic
> (error `22P05`). `scripts/db-up.mjs` therefore creates the app DB explicitly with `ENCODING 'UTF8'`.
> Production: any managed PostgreSQL created with UTF8.

## Schema (prisma/schema.prisma, migration `init`)
- Content: `Era, Topic, Article + ArticleTranslation (ml/en), ArticleVersion, ArticleReview, Person (+relations/teachers), Event, Place, Dynasty, TimelineItem, HistoricalMap/MapMarker/MapRoute, Reference (+links), GlossaryTerm`.
- Learning: `Quiz, Question, Answer, LearningPath, LearningPathItem, PathProgress, Badge, UserBadge, QuizAttempt`.
- User data: `User, Account, Session, VerificationToken (Auth.js), Bookmark, ReadingList(+Item), Highlight, Note, ReadingProgress, ReadingHistory, ArticleRating`.
- Ops: `Media, Feedback, SearchLog, Notification, Banner, Donation, AuditLog, AppSetting`.

Deliberate choices
- **Roles** are an enum on `User` (5 fixed CMS roles from the FRD), not a table; capabilities live in `src/lib/rbac.ts`.
- **Approval is derived**: "Reviewed by" comes from the latest `ArticleReview` with verdict `APPROVED` — no duplicated reviewer columns.
- **Question answers** use one `Answer` table for all four quiz types (see comments in the schema).
- `isDemo` flags sample rows; the UI labels them DEMO. Seed articles are **not** verified history.
- Indexes: era/order, status+publishedAt, scheduledAt, Hijri month/day (On this day), Hijri year, feedback status, search log.
- Not yet added (Step 8): `pg_trgm`/full-text indexes for Malayalam, Manglish and Arabic-variant search.

## Backend modules
| File | Purpose |
|---|---|
| `src/lib/content/repo.ts` | All public reads. Only `PUBLISHED` articles are exposed (FR-90). |
| `src/lib/workflow.ts` | Pure state machine (Draft → In Translation → In Review → Changes Requested/Approved → Published → Archived). |
| `src/server/article-workflow.ts` | Transactional transitions with role checks, review records, sources-required rule (FRD §9), versions (FR-87), audit log (FR-100), scheduled publishing (FR-92). |
| `src/lib/rbac.ts` | Capability matrix. Super Admin cannot approve (reviewers only). |
| `src/server/feedback.ts` + `actions/feedback.ts` | Error reports / topic suggestions / contact messages → `Feedback` (CMS queue, FR-93). Zod-validated, rate-limited, honeypot-ready. |
| `src/server/actions/search-log.ts` | Records searches for the "no results" report (FR-101). |

## Local CMS logins (DEMO only — created by the seed; password = `SEED_SUPER_ADMIN_PASSWORD`)
`admin@local.test` (Super Admin) · `editor@local.test` · `translator@local.test` · `reviewer@local.test` · `publisher@local.test`.
Never seed these in production (the seed refuses when `NODE_ENV=production`). Sign-in UI arrives in Step 6.

## Tests
`npm test` runs unit tests and **integration tests against the real DB** (`src/server/backend.integration.test.ts`): workflow gate, roles, versions, scheduling, Malayalam round-trip, On-this-day, search spelling variants, feedback validation/rate-limit.
