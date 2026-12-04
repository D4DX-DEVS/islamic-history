Shared UI strings live in messages.ts (owned by the shell). Each feature area adds its own file
`strings-<area>.ts` exporting `{ ml: {...}, en: {...} }` and picks by `await getLocale()` (server) or a `locale` prop (client).
