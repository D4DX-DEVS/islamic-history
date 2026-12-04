# Step 6 — shared brief for UI agents (authentication & accounts)

Read first: `docs/STEP4-AGENT-BRIEF.md` (rules 1–10 still apply: server components, i18n via own strings file, no fake buttons, responsive/accessible, tsc+lint only, no build/dev server, report ≤250 words, edit only your files).
Backend is DONE and tested (do not change it): `src/server/auth-core.ts`, `src/server/session.ts` (`getCurrentUser`, `requireUser`, `requireAdmin`), `src/server/actions/auth.ts`, `src/server/actions/account.ts`, `src/lib/auth-schemas.ts`, `src/lib/rbac.ts`, `src/auth.ts`. Read them to learn exact signatures and error codes.

## Server actions you can call (client components import them directly)
- `signInWithPassword({email,password,totp?}) -> {ok:true} | {ok:false, code}`; codes: `INVALID_CREDENTIALS RATE_LIMITED TOTP_REQUIRED TOTP_INVALID TWO_FACTOR_SETUP_REQUIRED ACCOUNT_DISABLED`.
- `signUp({name?,email,password})` -> same shape plus `EMAIL_TAKEN RATE_LIMITED` or a Zod message key (`password_short password_letter password_digit email_invalid name_short`). Signs the user in on success.
- `sendOtp(phone) -> {ok:true, delivery:'sent'|'dev-log'} | {ok:false, code:'INVALID_PHONE'|'RATE_LIMITED'|'SMS_NOT_CONFIGURED'}`; `signInWithOtp({phone,code})` -> `{ok:true}|{ok:false,code:'INVALID_CODE'|'RATE_LIMITED'}`. (In dev the code is printed in the SERVER console only; never show it in the UI.)
- `signOutAction()`.
- CMS 2FA enrolment: `adminBeginEnrollment({email,password}) -> {ok:true,secret,uri}|{ok:false,code}`; `adminConfirmEnrollment({email,password,code}) -> {ok:true,recoveryCodes:string[]}|{ok:false,code}`. Recovery codes are shown ONCE.
- Account: `updateProfile({name,language})`, `saveSettings(settings)` (see `settingsSchema` keys), `changeMyPassword({current,next})`, `deleteMyAccount({password?|confirmPhrase?})` (phrase = "DELETE" for accounts without a password), `toggleBookmark({target:'ARTICLE'|'PERSON'|'EVENT'|'PLACE', slug}) -> {ok:true,bookmarked}`, `rateArticle({slug,helpful})`, `saveQuizAttempt({quizSlug,score,total})`. All return `{ok:false, code:'SIGN_IN_REQUIRED'}` for guests — handle it by linking to /sign-in, never by pretending success.
- After a successful sign-in/up/out on the client call `router.refresh()` then `router.push(target)` (target from `?next=`; accept only paths starting with a single `/`, never `//` or a URL — open-redirect protection).
- Integrations: server reads `integrations` from `@/lib/env` (google, apple, sms…) and passes booleans down. Google/Apple buttons use `signIn("google")` / `signIn("apple")` from `next-auth/react` (client) ONLY when the boolean is true; otherwise render them disabled with "not configured". `next-auth/react` is installed.
- Guests: everything public keeps working without an account. The guest→account merge (FR-04) is NOT in scope (guests store nothing server-side).
- Never put the OTP, password, TOTP secret or recovery codes in URLs, localStorage or logs. TOTP secret + QR (use the already-installed `qrcode` package, `QRCode.toDataURL`, generated client-side from `uri`) are shown only during enrolment.
- Error messages must be translated (ml + en) and must not reveal whether an email exists beyond what the codes above allow.
