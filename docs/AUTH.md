# Authentication & permissions (Step 6)

## Model
- **Guests**: no account needed. The whole public site works; nothing is stored server-side for guests (so FR-04 "merge guest data on sign-in" has nothing to merge yet; offline/local data sync is Step 8).
- **Readers**: email + password, phone OTP, Google, Apple (the last two appear only when their keys exist — otherwise the buttons are disabled and say "not configured").
- **CMS users** (5 roles, FRD §2.2): email + password **and mandatory TOTP 2FA**. A CMS account with no 2FA can't sign in until it enrols; OAuth and OTP sign-in can never open a CMS session.

## Where things live
| Concern | File |
|---|---|
| Auth.js v5 config (providers, callbacks) | `src/auth.ts`; edge-safe part `src/auth.config.ts`; route `src/app/api/auth/[...nextauth]/route.ts` |
| Security logic (testable, no Next.js) | `src/server/auth-core.ts` |
| Route gate (coarse) | `src/middleware.ts` → `/admin/**` redirects to `/admin/login` without a CMS-role session |
| Authoritative checks | `src/server/session.ts`: `requireAdmin()` / `getAdminActor()` re-read the role from the DB, require 2FA enabled and a session younger than 12 h |
| Capability matrix | `src/lib/rbac.ts` (Super Admin deliberately **cannot** approve; only Scholarly Reviewer can) |
| Server actions | `src/server/actions/auth.ts`, `account.ts` |

## Controls implemented
- Passwords: bcrypt cost 12; policy ≥10 chars with a letter and a digit; constant-time compare even for unknown emails.
- **Failure-based** rate limits: 8 failed attempts / 15 min per account, 30 / 10 min per IP (successful logins never lock anyone out). OTP: 3 requests / 10 min per phone, 5 wrong tries per code, 5-minute expiry, single use, HMAC-hashed at rest.
- 2FA: TOTP secret AES-256-GCM encrypted at rest; one time-step can be used once (replay protection); 8 one-time recovery codes (stored hashed, shown once).
- Role is re-read from the DB on every token refresh, so demoting/removing a CMS user takes effect immediately.
- Account deletion (FR-06) requires the password (or typing DELETE for OAuth/phone accounts) and removes the user's data; feedback rows are kept anonymously. CMS accounts can only be removed by a Super Admin (keeps the audit trail attributable).
- **Hardening from the independent security review** (details and status per finding: `docs/SECURITY-REVIEW.md`):
  - Login limiter *reserves* the attempt before the bcrypt compare and releases it on success, so parallel guesses cannot beat the 8/15 min cap (`failureLimiter.hit/release`).
  - TOTP steps and recovery codes are consumed with conditional `updateMany` (compare-and-set): of two parallel logins with the same code exactly one succeeds.
  - JWT sessions are revoked by a password change or an admin 2FA reset: `User.sessionsValidAfter` is set and the `jwt` callback rejects tokens signed in before it (`src/lib/session-validity.ts`, 1 s tolerance; uses `signedInAt`, falling back to `iat`).
  - Client IP for rate limits comes from `src/server/client-ip.ts`, never from the client-controlled first `X-Forwarded-For` entry (see `TRUSTED_PROXY_HOPS` below).
  - Last-active-Super-Admin guard runs in a Serializable transaction (retried once on P2034).
  - Sign-out and account deletion clear the service worker's page cache (`docs/offline.md`).
  - Per-user limits (60/min) on article ratings and quiz attempts; push subscription endpoints are restricted to known push-service hosts (SSRF); admin upload size is checked from `Content-Length` before the body is parsed.
- Open-redirect protection on `?next=`; hard navigation after sign-in so the new cookie reaches middleware.

## 2FA troubleshooting: "my code is always invalid"
TOTP codes are time-based (RFC 6238: SHA-1, 6 digits, 30 s step). The server accepts the current step **±1 step (±30 s)** and this is deliberately not widened. If a correct authenticator is always rejected, the clock of the machine running the CMS is almost certainly wrong (observed: a Windows PC ~100 s fast with the Windows Time service stopped).
- At **enrolment**, the CMS now says so ("Your code is correct, but the clock of the computer running the CMS is out of sync…") when the code matches a window more than a minute away; at **login** the response stays a generic "invalid" (no hint to attackers) and the server log records `[2fa] … clock skew …` with the user id only (never a secret or code).
- Fix the clock: Windows: Settings > Time & language > Date & time > turn on *Set time automatically* > *Sync now* (service `w32time` must be running; elevated `w32tm /resync`). Linux/servers: enable NTP (chrony / systemd-timesyncd).
- A pending (unconfirmed) setup secret is reused for 15 minutes, so refreshing or pressing Start twice does not replace the secret you already scanned. If it expires or becomes undecryptable (e.g. `SESSION_SECRET` changed), press Start again and **scan the new QR / delete the old entry in the authenticator app**.
- Diagnostic: `node scripts/check-totp.mjs` (RFC 6238 vector, independent-implementation cross-check, drift window; uses throwaway secrets only).

## Configuration
`TRUSTED_PROXY_HOPS` (default `1`): number of reverse proxies you operate in front of the app. The client IP used for every rate limit is the `X-Forwarded-For` entry that many hops from the END of the list (the address your own proxy appended); leading entries are client-controlled and ignored. Fall-back order: `X-Forwarded-For` (if long enough) → `X-Real-IP` → `"local"`. Set it to `2` behind e.g. CDN + load balancer; with no proxy at all, direct clients all share the `"local"` bucket, so always run behind one in production.

`SESSION_SECRET` (≥32 chars) signs sessions **and** derives the key that encrypts 2FA secrets. **Rotating it signs everyone out and invalidates enrolled 2FA** (users re-enrol). Set it once per environment. See `.env.example` for Google/Apple/SMS keys and `docs/INTEGRATIONS.md`.

## Known limits / not done
- **No email verification or password reset yet** — needs SMTP (`SMTP_*`, not configured). Until then, registration activates immediately and a forgotten password cannot be reset by the user.
- Phone OTP: no SMS gateway integrated. In development the code is printed to the *server* console; in production it reports "SMS not configured".
- Rate limiting is in-memory (per server instance) — move to Redis/Upstash before running several instances.
- Quiz scores are self-reported by the browser (clamped server-side); server-side scoring is required before leaderboards/certificates (Phase 3).
- Apple Sign-In code path is written but untested (no Apple Developer credentials).
- Local seed CMS users (`admin|editor|translator|reviewer|publisher@local.test`) start **without** 2FA; the first login forces enrolment.
