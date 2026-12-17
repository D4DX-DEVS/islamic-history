# Database & backend (Step 5)

> **Now MongoDB.** The data layer moved from PostgreSQL to MongoDB (and media to DigitalOcean Spaces + CDN): see
> [MONGODB-SPACES.md](MONGODB-SPACES.md) for collections, indexes, kept SQL semantics, commands and rollback. The old PostgreSQL
> schema, migrations and migration scripts were removed after the migration (they remain in git history).

## Local setup
```powershell
npm install
npm run db:up                 # starts a local MongoDB replica set on :27017 — keep this terminal open
npm run db:indexes            # collections + indexes (first run)
npm run db:seed               # DEMO content + local CMS logins
```
`MONGODB_URI` (see `.env.example`) points at database **`islamic_history`**. Production: a managed MongoDB replica set.

## Schema (prisma/schema.prisma)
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
- Search runs on an in-memory index built from the database (`src/lib/search/service.ts`), so no database full-text index is needed.

## Backend modules
| File | Purpose |
|---|---|
| `src/lib/content/repo.ts` | All public reads. Only `PUBLISHED` articles are exposed (FR-90). |
| `src/lib/workflow.ts` | Pure state machine (Draft → In Translation → In Review → Changes Requested/Approved → Published → Archived). |
| `src/server/article-workflow.ts` | Transactional transitions with role checks, review records, sources-required rule (FRD §9), versions (FR-87), audit log (FR-100), scheduled publishing (FR-92). |
| `src/lib/rbac.ts` | Capability matrix. Super Admin cannot approve (reviewers only). |
| `src/server/feedback.ts` + `actions/feedback.ts` | Error reports / topic suggestions / contact messages → `Feedback` (CMS queue, FR-93). Zod-validated, rate-limited, honeypot-ready. |
| `src/server/actions/search-log.ts` | Records searches for the "no results" report (FR-101). |

## Books (Book · BookIntro · BookChapter · BookSubheading · BookFootnote)

Full books (first: *Millat-e-Islamiyah*) follow the source book's structure:

- **Book**: title, author, short description, slug, order, published.
- **BookIntro** (one per book): the Introduction (ആമുഖം) as its own section, never a chapter. Text with numbered parts, the author's signature, and its own footnotes.
- **BookChapter**: `number` (unique per book), name, description (the text before the first sub-heading), published.
- **BookSubheading**: heading and text, ordered by `sortOrder`.
- **BookFootnote**: `number` and text, owned by a chapter or by the introduction. The text cites it as `[^number]`.

Body text uses the book text format in `src/lib/books/format.ts`:
- a blank line starts a new paragraph;
- `> ` is a verse or quotation line;
- `--- 2` is the divider for numbered part 2;
- `### ` is a boxed note title, and `| ` is one of its lines;
- `**bold**` marks bold text.

Admin: **CMS → Books**. Open a book to manage its Introduction, chapters, sub-headings (add, edit, reorder, delete) and footnotes.

**Cross-links.** A book and each chapter can link to existing records: eras, articles, places, events, timeline entries and maps.
- Storage: id lists on `Book` and `BookChapter` (`eraIds`, `articleIds`, `placeIds`, `eventIds`, `timelineIds`, `mapIds`), kept in the admin's order, each with an index.
- Nothing is copied, and the linked models themselves are unchanged.
- On save, duplicates are removed and every id must name an existing record of the right kind (`saveLinks` in `src/server/cms/books.ts`).
- The website shows only published records (`src/lib/books/links.ts`), and records deleted later drop out.
- A book or chapter page shows the links as "Related content".
- An era, article, place, event or map page lists the published books and chapters that link to it, under "In books".
- A timeline entry opens its event page, or the timeline filtered to its era when it has no event.
- Admin: the "Related content" card on the book page and on each chapter page.

Public pages:
- `/books`
- `/books/<slug>`
- `/books/<slug>/introduction`
- `/books/<slug>/chapters/<number>`

Import a Word file. Run a dry run first; it prints the structure it found:

```
npx tsx scripts/import-book-docx.mts <file.docx> --slug <slug> [--title-en "..."] [--author-en "..."] [--unpublished] [--apply] [--replace]
```

## Local CMS logins (DEMO only — created by the seed; password = `SEED_SUPER_ADMIN_PASSWORD`)
`admin@local.test` (Super Admin) · `editor@local.test` · `translator@local.test` · `reviewer@local.test` · `publisher@local.test`.
Never seed these in production (the seed refuses when `NODE_ENV=production`). Sign-in UI arrives in Step 6.

## Tests
`npm test` runs unit tests and **integration tests against the real local MongoDB** (`src/server/backend.integration.test.ts`): workflow gate, roles, versions, scheduling, Malayalam round-trip, On-this-day, search spelling variants, feedback validation/rate-limit.
