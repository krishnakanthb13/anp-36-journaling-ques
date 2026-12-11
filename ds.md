# anp-36-journaling-ques — Code Audit & Resolution

**Scope:** `journaling-ques.js`, `lib/**/*.js`, `test/**/*.js`, `build/journaling-ques.compiled.js`, and the folder docs.
**Audit + fix date:** 2026-12-11
**Status:** ✅ **All in-scope findings resolved** (independently verified 2026-12-11; the verification pass also fixed one integration bug it found — the plain-flow footer printed a false `Questions Returned: 0.` when no `- Qn:` markers were recognizable; `0` now means "unknown" and omits the line). Tests grew **125 → 147**, bundle rebuilt at **41,946 bytes**, ESLint + Prettier clean. Remaining items are explicitly out of scope (see [Remaining / deferred](#remaining--deferred)).

## Verification (post-fix)

| Check | Result |
| :--- | :--- |
| Jest | **147/147 passing, 12/12 suites** (`node --experimental-vm-modules node_modules/jest/bin/jest.js anp-36-journaling-ques/test`) |
| Bundle | `build/journaling-ques.compiled.js` = **41,946 bytes**; contains the new code (redirect, MAX_TOKENS, returned-count, label mapping) |
| ESLint | Clean on entry + `lib/**` + `test/*.test.js` |
| Prettier | Clean at default width 80, run from inside the plugin folder (a repo-root run silently skips plugin files via the root `.gitignore`) |
| Docs | README, CODE_DOCUMENTATION, DESIGN_PHILOSOPHY, SECURITY, and the test report refreshed |
| Packaging | Added per-plugin `package.json` (`npm test`, `npm run build`) and `LICENSE` (GPL-3.0-or-later) |

## Resolution summary

| ID | Severity | Status | Fix | Regression test |
| :--- | :--- | :--- | :--- | :--- |
| B1 | 🟡 Medium | ✅ Fixed | `finishReason: MAX_TOKENS` is rejected even with partial text; both flows size the budget with `journalOutputTokenBudget` (ceiling raised 4,096 → 8,192) | `rejects a partial answer marked MAX_TOKENS…`, `journalOutputTokenBudget…` |
| B2 | 🟡 Medium | ✅ Fixed | `normalizeTopicSelection` maps host-echoed dropdown labels (`Random Topic`, `Custom...`, concrete `Topic - Situation`) back to values before resolution | `maps host-echoed dropdown labels back to their values…` |
| B3 | 🟡 Medium | ✅ Fixed (per your call) | Requested count stays in the footer; `Questions Returned:` is added only on a *known* mismatch (plain-flow marker count `0` = unknown, line omitted — false-zero fixed in the verification pass), and the completion alert names the shortfall. Nothing is hidden. | `records a Questions Returned line only when the count differs…`, `surfaces a mismatch…`, both flow tests, `omits the returned line… when plain markers are unrecognized…` |
| B4 | 🟡 Medium | ✅ Fixed | Each exported runner wraps its flow in a last-resort try/catch that best-effort alerts, so a missing/rejecting host `alert` cannot reject the action | `resolves instead of rejecting when the host alert is unavailable…` (both flows) |
| S1 | 🟡 Medium | ✅ Fixed | `fetch` now uses `redirect: "error"`, so `x-goog-api-key` can never be re-sent off-host by a followed redirect; the post-response host pin is retained | `posts prompt … redirect` assertion |
| S2 | 🟡 Medium | ✅ Fixed | `stripDangerousHtml`: handlers matched after `/` (`<img/onerror>`), control/bidi/invisible scrubbed first (collapses tab-obfuscated schemes), reference-style link definitions neutralized | `<img/onerror>`, `java\tscript:`, reference-definition, control-char tests |
| B5 | 🔵 Low | ✅ Fixed | Timeout errors tagged `timedOut` advance to the next model; genuine HTTP 504 keeps its same-model retry budget; spent deadline breaks both loops | `retries a genuine HTTP 504…`, `stops at the overall deadline…` |
| B6 | 🔵 Low | ✅ Fixed | `insertNoteContent` rejects a non-string body instead of forwarding it | `rejects non-string content…` |
| B7 | 🔵 Low | ✅ Fixed | Count clamped centrally in `promptTopicAndCount`; `parseNumberOfQuestions` also clamps a caller-supplied fallback | `clamps an out-of-range count centrally…`, `clamps a caller-supplied fallback…` |
| B8 | 🔵 Low | ✅ Fixed | `appendJournalFooter` defaults a missing/non-finite requested count; `Questions Returned` only when finite and different | `defaults a missing/non-finite requested count…` |
| E1 | 🔵 Low | ✅ Fixed | AI Report now sets/clears status like the with-hints flow | status-order assertion in `journalReport.test.js` |
| E2 | 🔵 Low | ✅ Fixed | A short/malformed prompt answer set throws instead of silently randomizing a topic | `rejects an incomplete answer set…` |
| E3 | 🔵 Low | ✅ Fixed | `stripDangerousHtml` scrubs control/bidi/invisible chars (preserving line feeds) | same security regression tests |
| E4 | 🔵 Low | ✅ Fixed | Budget ceiling raised to 8,192 so a 20-question request (estimate 4,112) is not capped below its estimate; returned list still sliced defensively | `journalOutputTokenBudget…` |
| E7 | 🔵 Very low | ⏭️ Accepted | `formatStamp` renders 2100 as `00`; a 2-digit year scheme cannot avoid this for every century, and it is far outside the plugin's lifetime | — |
| S3 | 🔵 Low | ✅ Fixed | `getApiKey` strips one matching surrounding quote pair from a pasted key | `strips one matching surrounding quote pair…` |
| Q1–Q10 | 🔵 Low | ✅ Done | Last-resort guard, shared/raised budget, truthful counts, redirect policy, label normalization, central clamps, per-plugin `package.json`, `LICENSE`, added test coverage, clarified budget comment | — |
| D1–D2 | 🔵 Low | ✅ Fixed | Docs refreshed to 147 tests / 41,946 bytes (after the verification-pass fix); SECURITY W2 reworded to state residual entity-encoding risk | — |

## Your two questions

**1. Does "Random Topic" randomize the existing list and pick one?**
Yes. `resolveJournalTopic()` resolves `Random Topic`, a bare `Custom...`, an empty selection, or (new) a host-echoed `Random Topic` label to `pickRandomJournalTopic()`, which indexes uniformly into the 29-entry `JOURNAL_TOPICS` list with injectable randomness (clamped to the valid range). It does **not** send a random word to the model. Tests cover the first/last entries, out-of-range values, and the label-echo path.

**2. Requested count vs. AI count — keep it simple.**
Implemented exactly that: the footer always records the **requested** count (`Number of Questions:`), captures what the **AI returned** with a `Questions Returned:` line when it differs, and the completion alert says e.g. *"Gemini returned 3 of the 5 requested questions. The note was saved with what was generated."* Nothing is hidden, and the layout is unchanged when the counts match.

## What changed, by file

### `lib/api/gemini.js`
- `redirect: "error"` on `fetch` (credential-safe redirect handling).
- Rejects `finishReason === "MAX_TOKENS"` even when text is present (no silent truncation).
- `timeoutError()` tags `err.timedOut`; retry loop breaks to the next model on timeout but lets a real HTTP 504 retry.
- Overall-deadline check now breaks both loops (`outer:` label).

### `lib/api/geminiPlain.js`
- No change in this round: it already forwarded the caller's scaled `maxOutputTokens` to the shared budget (wired in v0.0.13) — verified, left untouched. The `MAX_TOKENS` rejection in `gemini.js` covers this flow too, since it delegates to `generateContent()`.

### `lib/api/amplenote.js`
- `getApiKey` strips one matching quote pair.
- `insertNoteContent` rejects non-string content before touching the host.

### `lib/constants.js`
- `buildCompletionMessage(returned, requested)` surfaces count mismatches.
- `normalizeTopicSelection()` maps dropdown labels to values.
- Central count clamp in `promptTopicAndCount()`.
- `journalOutputTokenBudget` hardened for non-finite input; ceiling raised to 8,192.
- Plain prompt includes the resolved situation (kept from the current tree).

### `lib/utils/security.js`
- `EVENT_HANDLER_ATTR` matches a `/` separator (`<img/onerror>`).
- `DANGEROUS_MARKDOWN_DEF` neutralizes reference-style link definitions.
- `UNSAFE_INLINE_CHARS` scrubs control/bidi/invisible chars before matching (collapses `java\tscript:`), preserving `\n`.

### `lib/utils/markdown.js`
- `countQuestionMarkers()` infers the returned count for the model-formatted plain flow.
- `appendJournalFooter()` validates the requested count and emits `Questions Returned:` on mismatch.

### `lib/utils/coerce.js`
- `parseNumberOfQuestions` clamps the caller-supplied fallback.

### `lib/features/`
- `journalOptions.js`: rejects incomplete answer sets.
- `journalReport.js`: status messages, returned-count inference, mismatch alert, last-resort guard.
- `aiJournalQuestions.js`: returned-count capture, mismatch alert, last-resort guard.

### Tests
- Added regression tests across `constants`, `security`, `coerce`, `markdown`, `gemini`, `amplenote`, `journalOptions`, `journalReport`, and `aiJournalQuestions` (125 → 146 in the fix round; 147 after the verification-pass false-zero regression test).

### Docs & packaging
- `README.md`, `CODE_DOCUMENTATION.md`, `DESIGN_PHILOSOPHY.md`, `SECURITY.md` (Audit #5) updated; test report `.md/.txt/.log` regenerated.
- Added `package.json` and `LICENSE` (GPL-3.0-or-later, matching `package.json`).

## Remaining / deferred

- **Entity-encoded schemes** (`&#106;avascript:`) are not decoded by the heuristic blocklist. Documented in `SECURITY.md`; impact is self-directed (the model's text lands in the user's own note) and Amplenote may sanitize on render. A real sanitizer would be the robust long-term fix.
- **Two-digit year edge:** `formatStamp` uses `% 100`, so 2100 renders `00`. Far outside scope; accepted.
- **Real-timer 45s abort test:** the overall-deadline path is covered with a zero budget; a real 45-second timer test was not added (slow/flaky in CI).
- **W4 (root `npm audit` moderates):** unchanged — dev/test toolchain only, monitored per the triggers in `SECURITY.md`.
- **Model catalog IDs:** shared with `anp-30-quotes`; verifying them requires a live API key (not available here). The fallback chain still advances on an unknown id.

## Original audit snapshot (for reference)

The findings above were derived from a full source read, a Jest run, and targeted probes. Notable confirmed pre-fix behaviors: `MAX_TOKENS` partial text was returned as success; `resolveJournalTopic("Random Topic")` produced a literal custom topic; a short prompt array silently defaulted to a random topic; `fetch` followed redirects; and `<img/onerror=…>`, tab-obfuscated schemes, and reference-style link definitions passed the blocklist. Each is now locked by a named regression test listed above.
