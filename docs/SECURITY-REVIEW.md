# Independent security review: findings and status

| # | Severity | Finding | Status | Fix / where |
|---|---|---|---|---|
| 1 | Medium | SSRF: push `endpoint` accepted any https URL | Fixed | Host allow-list (`fcm.googleapis.com`, `updates.push.services.mozilla.com`, `*.push.services.mozilla.com`, `*.notify.windows.com`, `*.push.apple.com`); no credentials/ports. `src/server/push/subscription.ts` |
| 2 | Medium | Rate limits keyed on client-controlled first `X-Forwarded-For` hop | Fixed | `src/server/client-ip.ts` (`TRUSTED_PROXY_HOPS`, counted from the end) used by auth, feedback, push, share-card routes; documented in `.env.example`, `docs/AUTH.md` |
| 3 | Medium | Login limiter check-then-act around bcrypt (parallel guessing) | Fixed | Reserve with `hit()` before compare, `release()` on success; also `verifyPasswordOnly`. `src/server/auth-core.ts`, `rate-limit.ts` |
| 4 | Medium | Stale `scheduledAt` could publish later; non-atomic workflow writes | Fixed | `scheduledAt` cleared on every transition; conditional `updateMany` (`CONFLICT`); `publishDueArticles` only counts/audits rows it really published. `src/server/article-workflow.ts` |
| 5 | Medium | Service worker caches personalised HTML after sign-out | Fixed | `clearPrivateCaches()` on sign-out (account menu, CMS) and after account deletion; `docs/offline.md`. Best-effort (an offline tab may skip it) |
| 6 | Low | JWT sessions survive a password change | Fixed | `User.sessionsValidAfter` (migration `user_sessions_valid_after`), set by `changePassword` and admin 2FA reset, enforced in the `jwt` callback |
| 7 | Low | Non-atomic recovery-code and TOTP-step consumption | Fixed | Compare-and-set `updateMany` for both |
| 8 | Low | Last-Super-Admin guard racy | Fixed | Serializable transaction, one retry on P2034, `CONFLICT` if it still fails. Note: the integration test cannot isolate "last admin" without touching the seed admin, so it checks that concurrent demote/deactivate succeed cleanly |
| 9 | Low | Duplicate daily pushes from overlapping cron runs | Fixed | Claim `lastDailyOn` with conditional `updateMany` before sending; released if nothing was delivered. A crash between claim and send skips that day's push (accepted) |
| 10 | Low | `isSafeUrl` / CMS url field accepted `/\host` and control chars; media blocks accepted any URL | Fixed | Both reject backslash after `/` and control chars; image/gallery/audio/video(media) blocks require `/media/...`; only video may use YouTube |
| 11 | Low | Article save conflict check not atomic | Fixed | Row-locking conditional `updateMany` on `version` at transaction start; fresh read under the lock |
| 12 | Low | No per-user limits on rating / quiz attempts | Fixed | 60/min/user, `RATE_LIMITED` |
| 13 | Low | Upload read body before size check; `new URL(origin)` could 500 | Fixed | 411 (missing/invalid length) / 413 before `formData()`; invalid or `"null"` Origin on the progress beacon is 403 |
| 14 | Info | No Content-Security-Policy | **Follow-up (not fixed)** | Needs per-request nonces (Next inline scripts, Auth.js, JSON-LD); do it as its own change with report-only first |

## Notes
- Rate limiting is still in-memory per instance (see `docs/AUTH.md`); a shared store is needed before scaling out.
- The session revocation check uses `token.signedInAt` (stable) and falls back to `iat`, because Auth.js re-encodes `iat` on refresh.
- Sessions issued within 1 s before a password change survive (tolerance so a sign-in right after the change works).
