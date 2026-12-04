# Library, reading tracking, highlights & notes (Step 8)

FRD: FR-07, FR-50, FR-56, FR-59 (partial), FR-110, FR-111, FR-112 (existing quiz tab kept).

## Code map
- `src/server/library/` pure + DB logic (`progress`, `history`, `lists`, `highlights`, `anchor`, `schemas`, `most-read`) with tests (`anchor.test.ts`, `library.integration.test.ts`).
- `src/server/actions/library.ts` thin `"use server"` wrappers (guests get `SIGN_IN_REQUIRED`, Zod validation, rate limits).
- `src/app/(site)/library/progress/route.ts` sendBeacon target for the pagehide flush (same-origin check, Zod, monotonic).
- Reader: `highlights-layer.tsx` (context + painter), `selection-toolbar.tsx`, `notes-panel.tsx`, `reading-tracker.tsx`, `add-to-list.tsx`; `data-hl-root` / `data-block-id` attributes in `article-body.tsx`.
- Library tabs: History, Reading lists, Highlights & notes (`src/components/library/*`); `/library/export` print page.
- Home "Continue reading" card; CMS dashboard `getDashboard().mostRead` (ReadingHistory counts, last 30 days).

## Behaviour
- History: one `ReadingHistory` row per user+article per 30 min. Users with `analyticsOptOut` are not recorded (history feeds the most-read aggregate); their own progress is still stored. The History tab says so.
- Progress: scroll percent, sent at most every 10 s and on pagehide/hidden (sendBeacon). Server is monotonic (never lowers), completed at >= 90 %. Continue reading = latest unfinished article; link adds `?resume=1` which scrolls to the saved position.
- Highlights store text, blockId, start/end offsets in the block's plain text (`textContent`), lang, colour, note. On load the range is re-applied by exact offsets, else nearest text match, else listed in the notes panel as "Passage changed".
- Painting uses the CSS Custom Highlight API (no DOM mutation, so React-owned text is never touched). Browsers without it list highlights in the notes panel only (stated in the panel).
- Share as image calls `GET /api/share-card?slug=&q=`; non-image / error response -> honest toast. Uses Web Share with files if supported, else downloads the PNG.
- Guests: toolbar shows a sign-in link (Copy and Share still work). Guest local-first storage is not built here.
- Export: `/library/export`, print stylesheet + browser print dialog (no server PDF).

## Manual test
1. Sign in, open an article, scroll to ~50 %, wait 10 s, open `/library` -> History shows it; home shows Continue reading with a bar; "Resume" scrolls back.
2. Scroll past 90 % -> disappears from Continue reading (completed).
3. Select a sentence -> floating toolbar -> Highlight; reload -> still highlighted. Add note -> appears in the "Highlights & notes" dialog and in the library tab. Keyboard: select with Shift+arrows, Tab to the action-bar Highlight / Add note buttons.
4. Library: create list, add from the article "Add to list", rename, delete (confirm), clear history (confirm).
5. `/library/export` -> Print / Save as PDF.
6. Settings -> opt out of analytics, open an article: no new history row, progress still saved.

## Not verified end-to-end
Browser behaviour (selection toolbar placement, CSS Custom Highlight painting, sendBeacon on pagehide, Web Share with files, print layout) is not tested in a real browser here; only the pure anchor/progress logic and DB logic are covered by vitest. Share image depends on the share-card endpoint owned by another agent.

## Limits
Multi-paragraph selections are rejected (one block per highlight). Highlight text max 2000 chars, note 2000, list name 80, 50 lists, 500 items per list, 500 highlights per article. Home page now reads the session (dynamic rendering).
