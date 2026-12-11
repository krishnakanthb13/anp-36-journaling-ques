# Test Report — Journaling Questions (anp-36-journaling-ques)

| Metric              | Result                        |
| :------------------ | :---------------------------- |
| Total test suites   | 12 ✅                         |
| Total tests         | 125                           |
| Passed              | 125 ✅                        |
| Failed              | 0 ❌                          |
| Skipped             | 0 ⚠️                          |
| Confidence Score    | 9/10                          |
| Regression Coverage | Yes                           |

Run: `node --experimental-vm-modules node_modules/jest/bin/jest.js anp-36-journaling-ques/test --verbose` — 12/12 suites, 125/125 tests passing. Raw output in `journaling-ques.test.log`; plaintext summary in `journaling-ques.test.txt`.

## Suite Breakdown

| Suite                    | Tests | Covers                                                                                                                                 |
| :----------------------- | ----: | :------------------------------------------------------------------------------------------------------------------------------------- |
| `constants.test.js`      |    20 | Model catalog legacy filtering + `normalizeModel` fallback, fallback chain + 4 safety categories, 29 topics / 31 dropdown options, `pickRandomJournalTopic` clamping, `resolveJournalTopic` (custom override, random, sanitization), both prompt builders (original wording, plain-prompt situation clause, count defaults, `<>` injection stripping), shared token budget, schema/fields shape |
| `security.test.js`       |    16 | `sanitizeInline` collapse/strip/truncation incl. surrogate safety, `trimText`, `escapeMarkdownInline` (specials, entities, block starters), `stripDangerousHtml` blocklist (paired/nested elements, handlers, dangerous URLs, benign prose preserved), HTTPS + host-pinned redirect guards |
| `coerce.test.js`         |    10 | `normalizePromptResult` shapes (array, label-keyed, numeric, primitive) + empty-as-cancellation, `parseNumberOfQuestions` fallback/clamp/floor |
| `datetime.test.js`       |     4 | `formatStamp` zero-padding, `buildJournalStamp` original footer shape |
| `markdown.test.js`       |     7 | Structured rendering (heading/intro/Q-Hint-A numbering, dropped empties renumbered, blank-topic fallback, injection escaping), footer (original lines verbatim, verbatim stamp underscores, selection Category/Situation lines, Model line, topic escaping) |
| `gemini.test.js`         |    17 | `GeminiError`, `parseRetryAfter`, retry/fallback predicates, `extractText`, `describeError` mapping, request shape (header key — never in URL — safety settings, temperature, schema when given), missing-key/HTTP/blocked/truncated/empty/network errors, same-model retry, 404 model fallback, exhaustion message, structured normalization (caps, fence stripping, empty rejection) |
| `geminiPlain.test.js`    |     4 | Plain-text REST transport: single attempt, 4 safety categories, no response schema, caller token-budget forwarding, verbatim body; empty-response rejection; missing-key and HTTP-failure propagation |
| `amplenote.test.js`      |    17 | `getApiKey`/`requireApiKey` (non-string settings regression), wrapper delegation + unavailable-method errors, `alertFailure` sanitization/caps, `setStatus` safety, surrogate-safe `splitContentChunks`, chunked inserts over the host limit, uuid validation, encoded navigation + `false`-navigation conversion |
| `journalOptions.test.js` |     6 | Prompt shape (4 inputs incl. 31-option topic dropdown), positional + label-keyed answers, cancellation (null/empty), custom override + retired-model normalization, prompt-error propagation |
| `journalReport.test.js`  |    11 | AI Report end-to-end (prompt → REST plain text → stripped body → topic-titled tagged note with footer → navigate → completed alert), custom-topic title, cancel, missing key, prompt/generation/empty/insert/navigation failures with rollback messaging |
| `aiJournalQuestions.test.js` | 11 | AI Report with Hints end-to-end (tagged JSON payload → structured render → slice-to-count → footer with model), count clamp, Flash-Lite fallback on 404 with footer label, cancel, missing key, invalid/empty JSON, insert rollback, navigation failure, status ordering |
| `journaling-ques.test.js` |  2 | Entry shape: exactly `AI Report` + `AI Report with Hints` (both AI-named regression), wiring identity to the two feature runners |

## Regression Verification

Specific past fixes locked in by named regression tests:

- **Security W1 (SDK removal):** the legacy flow is exercised through the first-party REST client — single attempt, no `responseSchema`, 4 safety categories — with zero dynamic-import/SDK references in source or bundle.
- **Security W2 (HTML blocklist):** `<script>` paired content, nested `<svg><script>`, `<img onerror>`, and parenthesized Markdown `javascript:` links are stripped/neutralized before note insert, while benign prose (`a < b`, `<name>`) survives.
- **Empty-response guard:** whitespace-only model output is a generation failure in both flows; never a footer-only note with a false “Completed” alert.
- **Footer stamp verbatim:** `Journaling_Questions_YYMMDD_HHMMSS` is emitted with raw underscores (an earlier escape-everything version produced `Journaling\_Questions\_…`).
- **Prompt injection:** angle brackets are stripped before prompt interpolation, so a custom topic cannot close the `<journal_request>` tag or break the plain prompt.
- **Chunk append loop (modularize-era bug):** `splitContentChunks` concatenates back to the exact input and never splits a surrogate pair.
- **Empty prompt = cancellation:** empty array/object prompt results are treated as cancels, not blank answers; absurd question counts are clamped to 20 before reaching the prompt.
- **Navigation result:** `app.navigate` resolving `false` surfaces as “saved, but could not be opened”, never as a completed run.
- **Both-AI naming:** entry keys are exactly `AI Report` / `AI Report with Hints` (the plain flow is AI-generated too).

## Notes

- Three initial failures were test-expectation bugs (escaped parentheses in the fallback footer label, alert separator newline, zero-width-space stripping) — corrected in the tests; no source changes were made during this phase.
- Confidence is 9/10 rather than 10: no real-timer timeout test (45s abort path), `reportNote` is covered through both features instead of a dedicated unit file, the API barrel is covered via the entry/features, and all network traffic is mocked (no live Gemini calls).
