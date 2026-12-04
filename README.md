# Islamic History · ഇസ്‌ലാമിക ചരിത്രം

Malayalam-first (English second) web app for Islamic history, with a secure Admin CMS.
Next.js 15 · TypeScript · Tailwind · PostgreSQL · Prisma · Auth.js.

> **All history content in the demo seed is placeholder text marked DEMO. It is not verified history.**

## Run locally
```bash
npm install
cp .env.example .env            # then fill SESSION_SECRET (32+ random bytes), SEED_SUPER_ADMIN_PASSWORD (12+ chars) etc.
npm run db:up                   # local PostgreSQL (embedded, development only) — keep running
npx prisma migrate deploy
npm run db:seed                 # demo content + demo CMS accounts (refuses to run in production)
npm run dev                     # http://localhost:3000   ·   CMS: /admin/login
```
Demo CMS accounts (created by the seed): `admin | editor | translator | reviewer | publisher @local.test`, password = `SEED_SUPER_ADMIN_PASSWORD`. First CMS login requires setting up an authenticator app (2FA). The computer's clock must be correct (TOTP).

## Checks
```bash
npx tsc --noEmit && npm run lint
npx vitest run                  # unit + database integration tests (needs the local DB)
```

## Documentation (`docs/`)
`PROJECT-NOTE.md` (what exists, page by page) · `FRD-COVERAGE.md` (requirement status) · `AUTH.md` · `CMS.md` · `DATABASE.md` · `INTEGRATIONS.md` · `TEST-REPORT.md` · `SECURITY-REVIEW.md` · `offline.md` · `push.md` · `search.md` · `seo.md`.

## Status
Working locally; **not deployed**. Needs before production: managed PostgreSQL (UTF-8), HTTPS, real content and scholarly review, credentials for Google/Apple sign-in, SMS, email, storage and payments, a Content-Security-Policy, and verification of offline mode and push delivery in real browsers. Run behind a proxy and set `TRUSTED_PROXY_HOPS` (see `docs/AUTH.md`).
