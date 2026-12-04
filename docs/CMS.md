# Admin CMS (Step 7)

Sign in at `/admin/login` (password + mandatory TOTP, see AUTH.md). English-only UI, per the design prototype.

## Who can do what
| Capability | Super Admin | Content Editor | Translator | Scholarly Reviewer | Publisher |
|---|:-:|:-:|:-:|:-:|:-:|
| Edit article (ML + EN) | ✔ | ✔ | EN only | – | – |
| Submit for translation/review | ✔ | ✔ | ✔ | – | – |
| **Approve / request changes** | – | – | – | **✔** | – |
| **Publish / schedule** | ✔ | – | – | – | ✔ (APPROVED only) |
| Entities (eras, people, events…) | ✔ | ✔ | – | – | – |
| Media, quizzes, paths | ✔ | ✔ | – | – | – |
| Notifications, banners | ✔ | – | – | – | ✔ |
| Error-report queue | ✔ | ✔ | – | ✔ | – |
| Analytics | ✔ | – | – | – | ✔ |
| Users & roles, audit log, settings | ✔ | – | – | – | – |
Every role can view the dashboard, articles and content lists. Rules live in `src/lib/rbac.ts` and are enforced server-side (UI only hides).

## Editorial workflow (FR-89–92)
Draft → In Translation → In Review → Changes Requested / Approved → Published (→ Archived).
- Only a **Scholarly Reviewer** can approve (Super Admin cannot). Approval requires ≥1 source reference (FRD §9).
- A Publisher can publish only **Approved** content; otherwise the CMS shows *"Content must be approved by a reviewer first."*
- "Reviewed by <name>, <date>" on the public article is derived from the approval record — it cannot be typed in.
- Each save creates a version (autosave coalesces to ≤1/min); versions can be restored; every change is in the audit log.
- Translators can change only the English text of existing blocks (server merges `.en` leaves; structural changes rejected).

## Modules → routes → code
| Module | Routes | Core code |
|---|---|---|
| Dashboard / analytics | `/admin`, `/admin/analytics` | `src/server/cms/dashboard.ts` |
| Articles + editor + review | `/admin/articles[...]` | `src/server/cms/articles.ts`, `src/server/article-workflow.ts`, `src/lib/blocks.ts` |
| Entities (12 types) | `/admin/{eras,topics,people,events,places,dynasties,references,glossary,timeline,maps,banners,notifications}` | config registry `src/server/cms/crud/entities*.ts` |
| Quizzes, paths | `/admin/quizzes`, `/admin/paths` | `src/server/cms/{quizzes,paths}.ts` |
| Media | `/admin/media`, `/api/admin/media/upload`, `/media/*` | `src/server/cms/media.ts`, `src/server/storage` |
| Users & roles | `/admin/users` | `src/server/cms/users.ts` |
| Error reports, audit, settings | `/admin/{reports,audit,settings}` | `src/server/cms/{reports,audit,settings}.ts` |

## Known limits
- Editor is a **block editor** with inline `**bold**` / `*italic*` / `[link](url)` markup, not a WYSIWYG engine.
- Map and timeline blocks render as link cards in the reader (not embedded widgets). Quran refs are format-validated only — a human must verify the verse text.
- Notifications are stored/scheduled but **not delivered** (no push/email integration). Feature switches are stored but the public site doesn't read them yet (only the Hijri adjustment is applied).
- Audio is stored as uploaded (compression needs ffmpeg); S3 storage is a stub — files live in `./.uploads` and are served by `/media/*` (with Range support). Uploaded files are public by URL.
- Created CMS users get a one-time temporary password (no email); there is no password-reset flow yet.
- Most-read, downloads and live reading stats aren't tracked yet (Step 8).
- Dev helpers `scripts/dev-enrol-2fa.mts` / `dev-code.mjs` exist for local testing only; they refuse to run in production / read a local secrets file.
