# Push notifications and cron (FR-63, 64, 65, 66, 92, 98)

## What exists
- `PushSettings` (settings page): feature-detects serviceWorker / PushManager / Notification; asks permission only on the "Turn on" click; subscribes with the VAPID public key; POSTs to `/api/push/subscribe`. Toggles (daily story, on this day, reminders) and an IST time picker PATCH the row. "Turn off" deletes the row (DELETE) and unsubscribes the browser. Honest states: unsupported, iOS needs Home Screen install, permission denied, VAPID not configured. Preferences are cached in localStorage (there is no GET endpoint; the endpoint URL is the capability).
- `/api/push/subscribe` POST/PATCH/DELETE: Zod-validated (https endpoint, 87-char p256dh, 22-char auth, HH:mm), rate-limited, attaches `userId` when signed in, upserts by endpoint, refuses to touch a row owned by another user. A new subscription whose time already passed today starts tomorrow.
- `public/push-handler.js`: `push` shows `{title, body, url, tag}`; `notificationclick` focuses/opens same-origin paths only. Needs `public/sw.js` (OFFLINE agent) to `importScripts('/push-handler.js')`. It references `/icon-192.png`, which must exist (PWA agent) or the icon is simply omitted by the browser.
- `src/server/push/`: sender wrapper (injectable), message builders (daily story rotates by IST day over `dailyStory` articles sorted by slug, fallback latest `featuredOn`; on-this-day uses `toHijri` + `hijriAdjustDays`; reminder), `deliver.ts` (concurrency 10, 404/410 delete, other errors failureCount, drop at 5), `scheduler.ts` (`runDueNotifications`), `announce.ts` (audience, atomic send claim, scheduled promotion).
- Reminders (FR-65): signed-in, `reminders=true`, unfinished `PathProgress` untouched for 3 days, one per 3 days (tracked as `AuditLog` rows `push.reminder`, since the schema has no column for it).
- CMS `/admin/notifications` (capability `notification.send`: Publisher, Super Admin): list with status/delivery counts, create/edit, Schedule (UTC time, sent by cron), Send now (confirm dialog), delete unsent, delivery summary. Sent notifications are read-only and cannot be re-sent. Audit actions: `notification.create|update|schedule|send|delete`. Without VAPID, Send now is disabled and nothing is marked sent.

## Cron
Both routes need `Authorization: Bearer $CRON_SECRET` (constant time; 401 otherwise; always 401 if the secret is unset or under 8 chars). GET and POST accepted.
- `/api/cron/notifications` every 15 min: `runDueNotifications`. Returns `{considered, due, served, messagesSent, removed, failed}`.
- `/api/cron/publish-scheduled` every 5-15 min: `publishDueArticles` + scheduled announcements. Returns `{articlesPublished, notificationsSent, delivered, failed}`.

Vercel (`vercel.json`; Vercel sends `Authorization: Bearer $CRON_SECRET` automatically when the env var is set):
`{"crons":[{"path":"/api/cron/notifications","schedule":"*/15 * * * *"},{"path":"/api/cron/publish-scheduled","schedule":"*/10 * * * *"}]}` (sub-daily schedules need a paid Vercel plan).
System cron: `*/15 * * * * curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://YOUR-HOST/api/cron/notifications`.
GitHub Actions: a workflow with `on: schedule: - cron: "*/15 * * * *"` running the same curl with `${{ secrets.CRON_SECRET }}` (Actions schedules can be delayed several minutes).

## Manual test procedure (NOT verified end-to-end in development)
1. Set VAPID_* and CRON_SECRET in `.env`; serve over HTTPS or localhost; ensure `/sw.js` imports `/push-handler.js`.
2. Settings page: Turn on, accept the prompt; check a `PushSubscription` row exists. Change toggles/time; row updates. Turn off; row gone.
3. Set `notifyTime` to a past time and `lastDailyOn` null for that row, run `curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/notifications`; a notification appears; clicking opens the article. A second call the same day sends nothing.
4. CMS: create an announcement, Send now; check the delivery counts and audit row. Schedule one 2 minutes ahead and call `/api/cron/publish-scheduled`.
5. iOS: install to Home Screen first (iOS 16.4+).

## Limits
Real delivery to browser push services (FCM, Mozilla, Apple) is not verified here; tests use a fake sender. Scheduled times are entered in UTC. Delivery time resolution equals the cron interval. The in-memory rate limiter is per instance.
