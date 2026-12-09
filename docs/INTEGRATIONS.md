# External integrations — what is needed (nothing is faked)

| Feature | Env vars | Status |
|---|---|---|
| MongoDB | `MONGODB_URI` | Working (local replica set via `npm run db:up`). Production: managed replica set (Atlas / DigitalOcean). See `docs/MONGODB-SPACES.md`. |
| Google sign-in | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Wired; enabled automatically when both are set. Redirect URI: `{APP_URL}/api/auth/callback/google`. |
| Apple sign-in | `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | Wired (secret JWT generated), **untested** — needs an Apple Developer account. Redirect: `{APP_URL}/api/auth/callback/apple`. |
| Phone OTP SMS | `SMS_PROVIDER`, `SMS_API_KEY`, `SMS_SENDER_ID` | **No gateway adapter yet.** Provider choice is an open decision (India: DLT-registered sender/templates are required by TRAI). Implement in `src/server/sms.ts`. |
| Email (receipts, reset, verification) | `SMTP_*`, `EMAIL_FROM` | Not built (Step 8/9). |
| File storage + CDN (DigitalOcean Spaces) | `DO_SPACES_KEY`, `DO_SPACES_SECRET`, `DO_SPACES_ENDPOINT`, `DO_SPACES_BUCKET`, `DO_SPACES_FOLDER`, `DO_SPACES_CDN_ENDPOINT` | Built; enabled when all are set (else local `./.uploads`). **Not yet verified against a real bucket.** See `docs/MONGODB-SPACES.md`. |
| Web Push | `VAPID_*` | Not built (Step 8). Generate keys with `npx web-push generate-vapid-keys`. |
| Donations | `RAZORPAY_*` | Not built (Phase 2); gateway and iOS payment rules are an open decision (FRD §12 Q5). |

Open decisions that block features: SMS provider · payment gateway · whether the app is free/paid · English = full translation or UI only.
