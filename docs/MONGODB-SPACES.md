# MongoDB + DigitalOcean Spaces/CDN

The app's data lives in **MongoDB** (via Prisma's MongoDB connector) and uploaded media in **DigitalOcean Spaces**, delivered through
the **Spaces CDN**. PostgreSQL is no longer used by the app; it is kept only as the migration source and the rollback copy.

## Environment
| Variable | Used for |
|---|---|
| `MONGODB_URI` | Required. A **replica set** (Atlas, DigitalOcean Managed MongoDB, or `npm run db:up` locally): Prisma transactions need one. |
| `DO_SPACES_KEY`, `DO_SPACES_SECRET` | Spaces access key (server only). |
| `DO_SPACES_ENDPOINT` | Region endpoint, e.g. `https://sgp1.digitaloceanspaces.com`: uploads, deletes, signed URLs. |
| `DO_SPACES_BUCKET` | Bucket name. |
| `DO_SPACES_FOLDER` | Key prefix inside the bucket (optional). |
| `DO_SPACES_CDN_ENDPOINT` | CDN origin, e.g. `https://<bucket>.sgp1.cdn.digitaloceanspaces.com`: public delivery only. |
| `DATABASE_URL` | Legacy PostgreSQL (migration script / rollback only). |

`src/lib/env.ts` validates these at boot (`src/instrumentation.ts`): a missing/invalid `MONGODB_URI` or a **partly** filled Spaces
configuration stops the server with a message that names the variables (never their values). All Spaces variables empty = uploads stay
on local disk (`./.uploads`, development). None of these variables is `NEXT_PUBLIC_`, so none reaches the browser.

## Data model
- One collection per Prisma model (57), same names and fields. `_id` = the existing cuid string, so URLs, references, audit-log
  entity ids, bookmarks and offline-sync keys are unchanged.
- References stay normalised (no embedding): the app reads them with Prisma `include`/`select`, so query shapes and business logic
  are unchanged. JSON columns (article blocks, snapshots, GeoJSON, quiz answers, audit detail, settings) are native sub-documents.
- The 10 former composite-key join tables (`ArticlePerson`, `EventPerson`, …) have their own `_id` plus a unique index on the old key,
  so `articleId_personId`-style selectors still work.
- **Indexes** come from `scripts/mongo/indexes.mts` (`npm run db:indexes`), derived from the schema: every `@unique`/`@@unique`/
  `@@index` plus one index per foreign key (122 in total). Do **not** run `prisma db push`: optional unique fields (`User.email`,
  `User.phone`, `Bookmark(userId, articleId)` …) need *partial* unique indexes, because MongoDB, unlike SQL, treats null as a value.

### PostgreSQL behaviour kept on MongoDB (`src/lib/db.ts`)
1. Omitted optional fields are written as explicit `null` (all create paths, nested included), so `field: null` / `not: null` filters
   match exactly as before.
2. `contains` / `startsWith` / `endsWith` values are regex-escaped (Prisma passes them to MongoDB as unescaped regular expressions).
3. `lt` / `lte` on nullable fields never match null (MongoDB orders null below every value; SQL never matches NULL).
4. Interactive `$transaction`s are retried on a write conflict (P2034): PostgreSQL made the second writer wait and re-check; MongoDB
   aborts it. The retry re-reads, so conditional writes ("exactly one wins") behave as before.
5. An empty `createMany` returns `{ count: 0 }` (MongoDB rejects an empty insert).
6. Foreign keys: the CMS CRUD engine (`src/server/cms/crud/delegate.ts`) checks that linked ids exist and raises P2003 like the
   database did. Other write paths already validate ids before writing.
Raw SQL was replaced: dashboard daily series → `aggregateRaw` (`$dateToString` in Asia/Kolkata); media "embedded in article body"
lookup → JSON scan of article bodies; quiz-attempt de-duplication by JSON path → `findRaw` on `answers.opKey`.
The last-Super-Admin guard (`src/server/cms/users.ts`) writes a shared lock document so concurrent demotions conflict, replacing
`Serializable` isolation.

## Media: Spaces + CDN
- `src/server/storage/index.ts`: `SpacesStorage` (S3 API) when Spaces is configured, else `LocalStorage`. Object key
  `<DO_SPACES_FOLDER>/<32 hex>.<ext>` (+ `-t.webp` thumbnail for images). Public objects: `ACL public-read`,
  `Cache-Control: public, max-age=31536000, immutable`, correct `Content-Type`. Private objects (`visibility: "private"`): `ACL private`,
  `no-store`, read only through `signedUrl()` (signed against `DO_SPACES_ENDPOINT`, never the CDN). The media library has no private
  files today.
- Upload rules are unchanged (byte sniffing, size limits, image re-encoding/EXIF stripping in `src/server/cms/media.ts`). A failed
  upload or DB insert removes the objects already written; a failed object delete is logged and reported by `npm run media:check`.
- **Database rows keep `/media/<key>`.** Public pages get the CDN URL (`src/lib/media-url.ts`, applied in `src/lib/content/repo.ts`).
  `/media/<key>` keeps working as a same-origin fallback (it streams from Spaces), so old links, embeds and offline copies never break.
- **Cache busting:** keys are random and never reused; new or replaced files always get a new URL, so objects are cached as immutable.
  A deleted file can stay in the CDN edge cache until it expires; nothing links to it any more.
- **Offline reading:** downloads store media under `/media/<key>`; the service worker answers requests for the CDN URL from that
  copy. For the runtime image cache to keep CDN images, add a CORS rule on the bucket: origin = your site, methods GET/HEAD.

## Commands
```powershell
npm run db:up            # local MongoDB replica set on :27017 (keep running)
npm run db:indexes       # create collections + indexes (idempotent)
npm run db:seed          # DEMO content + local CMS logins
npm run db:reset         # LOCAL only: drop, re-index, seed
npm run db:pg:up         # legacy local PostgreSQL (rollback / migration source)
npm run db:pg:backup     # JSON + schema backup of PostgreSQL into backups/
npm run db:migrate       # copy PostgreSQL -> MongoDB, verify every document (--reset to overwrite)
npm run media:to-spaces  # copy ./.uploads files to Spaces and verify sizes (-- --dry-run to preview)
npm run media:check      # bucket vs media library: orphans and missing objects
```

## Rollback
1. Set the app back to PostgreSQL: restore `prisma/postgres/schema.prisma` as `prisma/schema.prisma` and the previous `src/lib/db.ts`
   (git), `npx prisma generate`, `npm run db:pg:up`. The PostgreSQL database was only read by the migration.
2. A backup of PostgreSQL is in `backups/pg-<timestamp>/` (`schema.sql` = applied migrations, one JSON file per table, `counts.json`).
3. Media: empty the `DO_SPACES_*` variables and the app serves `./.uploads` again (files were copied, never moved). Stored URLs are
   `/media/<key>` in both setups.
