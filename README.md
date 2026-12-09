# Islamic History · ഇസ്‌ലാമിക ചരിത്രം

Malayalam-first (English second) web app for Islamic history, with a secure Admin CMS.
Next.js 15 · TypeScript · Tailwind · MongoDB · Prisma · Auth.js · DigitalOcean Spaces + CDN.

> **All history content in the demo seed is placeholder text marked DEMO. It is not verified history.**

## Run locally
```bash
npm install
cp .env.example .env            # then fill SESSION_SECRET (32+ random bytes), SEED_SUPER_ADMIN_PASSWORD (12+ chars) etc.
npm run db:up                   # local MongoDB replica set (development only) — keep running
npm run db:indexes              # collections + indexes (do not use prisma db push / migrate on MongoDB)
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
Working locally; **not deployed**. Needs before production: a managed MongoDB replica set, a DigitalOcean Spaces bucket with CDN, HTTPS, real content and scholarly review, credentials for Google/Apple sign-in, SMS, email, storage and payments, a Content-Security-Policy, and verification of offline mode and push delivery in real browsers. Run behind a proxy and set `TRUSTED_PROXY_HOPS` (see `docs/AUTH.md`).
