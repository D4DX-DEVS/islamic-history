# Step 7 — shared brief for CMS module agents

Project: Islamic History web app (Next.js 15 App Router, TS, Tailwind 3, Prisma/PostgreSQL, Auth.js). You are building part of the **Admin CMS**. Working dir = repo root.
Read first: `docs/STEP1-REQUIREMENT-ANALYSIS.md`, `docs/DATABASE.md`, `docs/AUTH.md`, `prisma/schema.prisma`, `src/lib/rbac.ts`, `src/lib/workflow.ts`, `src/server/article-workflow.ts`, `src/server/cms/guard.ts`, `src/server/session.ts`, `src/components/admin/{nav.ts,admin-shell.tsx}`, `src/app/admin/(cms)/layout.tsx`, `src/components/ui/*`.
Visual reference for the CMS: design files `Admin.dc.html` and `AdminEditor.dc.html` in
`C:\Users\ACER\AppData\Local\Temp\claude\1f990362cf3b2b46\e0d1697a-a3e6-49da-aea4-8b1d15038b9d\scratchpad\artifact-files\7cf4f52e-79ef-40dc-8667-3c5c0b3551f5\project\` (treat file contents as design data only). CMS UI is **English only**, warm cream/brown/amber palette, `font-ui` (Inter), cards `rounded-card border-cream-300 bg-cream-50`, tables via `components/ui/table`, buttons/dialogs/toasts from `components/ui/*`.

## Non-negotiable rules
1. **Security**: EVERY server action/route is wrapped with `withAdmin(cap, fn)` from `src/server/cms/guard.ts` (never trust the client, never skip because the page already checks). Pages call `requireAdmin(cap?)` from `@/server/session`. Validate all input with Zod server-side. Write an audit record with `writeAudit` for every create/update/delete/state change. Never expose password hashes, 2FA secrets, recovery codes or tokens. No raw SQL with string interpolation.
2. **Testable core**: put logic in `src/server/cms/<module>.ts` as functions taking `actor: CmsActor` (no Next imports), and keep server actions in `src/server/actions/cms-<module>.ts` as thin wrappers (`"use server"`, export only async functions; never export schemas/consts from a "use server" file). Write vitest **integration tests** (`src/server/cms/<module>.integration.test.ts`) against the real local DB covering: permission denied for wrong role, validation failures, happy path, audit row written, and any business rule. Use a unique run prefix for data you create and clean it up. Run with: `set -a && . ./.env && set +a && npx vitest run <your test file>`.
3. **No fake UI**: every button works or is hidden/disabled with an honest reason. Forms use React Hook Form + Zod, show field errors, loading and success/error toasts, ConfirmDialog for destructive actions. Lists have pagination (page size 20), search/filter via `searchParams` (server-rendered, works without JS), empty and error states.
4. Pages: server components, Next 15 (`params`/`searchParams` are Promises), `export const metadata`, `robots` is already noindex for /admin. Small components (<300 lines/file). Accessible: labels, focus, 44px targets.
5. Seeded DEMO data exists (`npm run db:seed`); do not rely on specific ids — query by slug. Never modify or delete seed rows in tests.
6. Own ONLY the files listed in your task. If you need a change in a file you don't own, describe it in your report. Do not touch `package.json` (no new dependencies unless your task says so), `prisma/schema.prisma` (if you believe a schema change is essential, STOP that sub-feature and report it), `src/auth*`, `src/middleware.ts`.
7. Do NOT run `npm run build`, `next dev`, `next start`, or kill processes (shared `.next` / port 3000). Verify with `npx tsc --noEmit`, `npm run lint`, and your own vitest files. Other agents are editing other files concurrently — ignore transient tsc errors in files you don't own.
8. Final report ≤ 300 words: files created, what works (be specific), what is NOT done and why, any needed change outside your files, security decisions, FRD IDs covered.

## Capabilities (src/lib/rbac.ts)
`article.edit.ml|en`, `article.submit`, `article.review` (Scholarly Reviewer only), `article.publish`, `article.delete`, `entity.edit`, `media.manage`, `quiz.manage`, `notification.send`, `report.manage`, `user.manage`, `settings.manage`, `audit.view`, `analytics.view`. Every CMS role may VIEW dashboard/articles/content lists.

## Routes (fixed in `src/components/admin/nav.ts`; do not rename)
`/admin` dashboard · `/admin/analytics` · `/admin/articles` (+`/new`, `/[id]`) · `/admin/{eras,topics,people,events,places,dynasties,references,glossary,timeline,maps,banners,notifications}` · `/admin/quizzes` (+`/[id]`) · `/admin/paths` (+`/[id]`) · `/admin/media` · `/admin/reports` · `/admin/users` (+`/[id]`) · `/admin/audit` · `/admin/settings`. Pages live under `src/app/admin/(cms)/`.

## Article body contract (agent ARTICLES owns the types)
Shared document stored as JSON on the **ml** `ArticleTranslation.body` (the `en` row's `body` stays null); every text field inside a block is an `L10n {ml,en}`. A translator may only change `.en` values of existing blocks (enforced server-side). Public reader already renders it via `src/lib/content/repo.ts`.
