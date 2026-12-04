# Search v2 (FR-41, 42, 43, 44, 45, 108, 109)

## What exists
- `src/lib/search/phonetic.ts`: `romanize(ml)` (Malayalam letters, chillus, conjuncts, vowel signs -> Latin), `skeleton(latin)` (consonant skeleton: kh/q/k, th/dh/z/s, w/v, vowels, doubled letters, trailing h conflated; leading vowel kept as a/i/u so Umar != Amr), `tokenize` (drops `ibn/bin/al-` particles and honorifics such as `(റ)`, `(RA)`, ﷺ), Arabic normalisation (diacritics, tatweel, alef/ya/ta marbuta), edit distance.
- `src/lib/search/engine.ts`: pure index + ranking (exact > prefix > token-prefix > substring > typo with edit distance <= 1 for keys >= 5 chars; title/alternate names over summary over linked-person names), era / type / length filters (short < 5, medium 5-15, long > 15 min; articles only), year search, "did you mean".
- `src/lib/search/service.ts`: builds the index from the DB (published articles, people incl. alternateNames, events, places, topics, glossary, quizzes), 60 s TTL cache, `invalidateSearchIndex()`, `runSearch()`, `popularSearches()`. Article hits are re-checked against the DB (`status = PUBLISHED`) so an article unpublished inside the cache window is never shown.
- `repo.search()` delegates to `runSearch()` (same signature).
- `/search`: GET form (works without JS), year banner, did-you-mean (only at 0 results), recent searches (localStorage `ih.recentSearches`, max 8, clear button, never sent to server), popular searches (SearchLog: results > 0, last 30 days, >= 2 occurrences; the card is hidden when none). Zero-result searches are still logged.

## Year rule (FR-108)
A bare number >= 1000 is CE, a smaller one is AH; "AH"/"ഹി" or "CE"/"AD" overrides. Accepted: `1 AH to 11 AH`, `1-11 AH`, `1498`, `1498 CE`, `1 ഹി മുതൽ 11 ഹി വരെ`, `year 622`. Events match on yearHijri / yearGreg (the other calendar is approximated only if a record lacks the queried one); articles linked to those events or from eras overlapping the range follow. The rule is printed on the page.

## Manual test
1. `/search?q=khalid`, `khaled`, `ഖാലിദ്`, `خالد`, `usman`, `omar`: the person appears first.
2. `/search?q=1 AH to 11 AH`: banner "Showing events from 1 AH – 11 AH".
3. `/search?q=khalidd` -> suggestion link if 0 results. Search twice, reopen: recent list shows; "Clear" empties it.
4. Popular appears only after the same query (with results) is searched >= 2 times in 30 days.

## Tests
`npx vitest run src/lib/search` (unit table, parser, 5,000-doc benchmark < 100 ms/query, integration against the seeded DB incl. unpublished exclusion).

## Limits / notes
- Phonetic keys are heuristic: th->s and dh->s conflations mean e.g. "Thabit" and "Sabit" match, while Malayalam ത (t) and ഥ (th) names are distinct. Arabic queries match Arabic fields only (no Arabic->Latin transliteration).
- CMS actions that publish/unpublish content should call `invalidateSearchIndex()` (outside my files; otherwise changes show within 60 s, and unpublished articles are filtered immediately by the DB check).
- Voice search is not built (Phase 3). Not verified in a real browser: localStorage recent searches and page rendering (unit/integration-tested logic only).
