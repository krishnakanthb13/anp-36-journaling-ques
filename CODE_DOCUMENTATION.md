# Technical Architecture & Code Documentation: Journaling Questions

## 1. System Overview

Journaling Questions is a single-entry Amplenote plugin with two AI flows behind one shared prompt:

```
appOption["AI Report"]            → runJournalReport          (plain-text flow)
appOption["AI Report with Hints"] → runAiJournalQuestions     (structured flow)
                                      │
        both: requireApiKey → collectJournalOptions (model + topic dropdown + custom + count)
                                      │
  AI Report:            buildPlainJournalPrompt ──► generatePlainText (REST, 1 attempt)
                                                   ──► stripDangerousHtml ──► footer ──► saveReportNote
  AI Report with Hints: buildStructuredJournalPrompt (tagged JSON)
                                                   ──► generateStructuredFields (REST + JSON schema,
                                                       retry + Flash-Lite fallback chain)
                                                   ──► renderAiJournalQuestions ──► footer (Model) ──► saveReportNote
                                      │
        saveReportNote: createNote(topic, [-reports/-journal-ques]) ──► insertNoteContent ──► openNote
                        (insert failure ⇒ delete the just-created note, then alert)
```

Trust boundaries: the only outbound calls are `fetch` to `generativelanguage.googleapis.com` (both flows use the first-party REST client in `lib/api/gemini.js`; there are no bundled or dynamically imported third-party runtime dependencies). Only the resolved topic/situation and question count ever leave the device. The Gemini API key comes from `app.settings["Gemini API Key"]` and is sent solely as an `x-goog-api-key` header. All model output is treated as untrusted bytes (see §3).

## 2. Component Specifications

### 2.1 `journaling-ques.js` (entry point)
Thin orchestrator (<30 lines): imports the two feature runners and exports the plugin object with `appOption: { "AI Report", "AI Report with Hints" }`. No logic lives here, so the bundle entry stays stable even as flows evolve.

### 2.2 `lib/constants.js`
Single source for configuration and prompt construction:
- **Model catalog** mirrored from anp-30-quotes (5 selectable, 2 legacy hidden; default `gemini-3.1-flash-lite`), Flash-Lite fallback chain, retry/timeout/token budgets, caps (topic 120, question/hint 300, intro 800), and the shared 4-category `GEMINI_SAFETY_SETTINGS`.
- **`JOURNAL_TOPICS`** — 29 `{ id, category, topic, situation }` entries (Self-Reflection 5, Emotions 8, Relationships 5, Life Situations 11). Dropdown labels are short `Topic - Situation` phrases (max 57 chars, no repeated topic/category words; categories are retained in the data for the note footer). `resolveJournalTopic()` maps selection + optional custom text (custom wins, sanitized/capped) to a concrete `{ id, topic, category, situation }`, resolving Random/bare-Custom to a random concrete entry via injectable randomness. `normalizeTopicSelection()` first maps a host-echoed dropdown **label** back to its option value, so a label like `Random Topic`/`Custom...` still randomizes instead of becoming a literal custom topic.
- **Prompt builders:** `buildPlainJournalPrompt()` preserves the original plugin's wording/example shape (model formats its own Markdown) and appends the resolved situation when one exists. `buildStructuredJournalPrompt()` sends `{"topic","situation","numberOfQuestions"}` JSON inside a `<journal_request>` tag with a treat-as-data instruction and angle brackets stripped. `promptTopicAndCount()` clamps the count to 1–20 centrally. Paired with `JOURNAL_QUESTIONS_SCHEMA` (`{ intro, questions: [{ question, hint }] }`) and `JOURNAL_QUESTIONS_FIELDS` (normalization types).
- **`journalOutputTokenBudget(count)`** scales the output budget per question (floor 2,048, ceiling 8,192) so a max-size request is not capped below its estimate; `buildCompletionMessage(returned, requested)` surfaces a count mismatch in the completion alert.
- Alert texts (cancelled/started/completed, disclaimer prompt) are preserved verbatim from the original plugin.

### 2.3 `lib/api/amplenote.js`
The only module besides the entry point that touches `app.*`. `getApiKey` type-checks the hand-editable setting (non-strings → `""`) and strips one matching quote pair from a pasted key; missing methods throw a clear unavailable error instead of a TypeError deep in a feature. `insertNoteContent` rejects a non-string body, validates the UUID, and chunks content at 90,000 chars (host limit 100k) with surrogate-safe splitting; `openNote` converts a host `false` navigation result into a throw so callers can report “saved, but could not be opened”.

### 2.4 `lib/api/gemini.js`
First-party REST client (shared shape with anp-30/anp-35): HTTPS pre-flight assertion, `redirect: "error"` so a followed redirect can never re-send the `x-goog-api-key` header off-host, host-pinned response-URL verification, `AbortController` timeout covering the body read, `Retry-After`-aware retries on 429/5xx/network with per-model attempts and Flash-Lite fallback on 404/model-not-found, sanitized error mapping, and `generateStructuredFields()` — `responseMimeType: application/json` + schema, fence-tolerant JSON parsing, per-field single-line sanitizing/caps, empty-question filtering, and a required-field non-empty guard.
- **Truncation is a failure:** a response with `finishReason: "MAX_TOKENS"` is rejected even when it carries partial text, so a truncated question list can never be saved as a complete note.
- **Timeout vs. HTTP 504:** our own abort timeout is tagged `timedOut` and advances to the next model immediately; a genuine HTTP 504 stays retryable on the same model. The overall deadline breaks out of both loops once spent.

### 2.5 `lib/api/geminiPlain.js`
Single-attempt plain-text transport for **AI Report**: delegates to `generateContent()` (no schema, no retry/fallback — original single-attempt semantics) with the caller's shared scaled output-token budget, and rejects empty/whitespace responses so a blank body can never become a footer-only note. It replaced a dynamically imported third-party SDK (unpinned `esm.run` URL) in the security remediation; see `SECURITY.md`.

### 2.6 `lib/features/`
- `journalOptions.js` — shared prompt collection: model select (anp-30 catalog), topic dropdown + custom override, question count (parsed/clamped 1–20, default 5). Returns `null` on cancellation (including empty host answers); a short/malformed answer set throws so the caller reports “Could not read your journaling options” instead of silently randomizing a topic the user did not choose.
- `journalReport.js` — AI Report: plain prompt (topic + situation when a dropdown topic was picked) → REST text with the shared scaled token budget → `stripDangerousHtml()` blocklist → infer the returned count from `- Qn:` markers → footer including the selected `Model:` line and a `Questions Returned:` line on mismatch → shared save. Status messages bracket generation/save and are cleared on failure.
- `aiJournalQuestions.js` — AI Report with Hints: tagged-JSON prompt → structured fields (user's model first, then Flash-Lite chain) → slice to requested count → deterministic render → footer with actual model (fallback annotated) and `Questions Returned:` on mismatch → shared save. Status messages bracket generation/save and are always cleared.
- Both exported runners wrap their flow in a last-resort `try/catch` that best-effort alerts, so an unavailable/rejecting host `alert` cannot escape as an unhandled action rejection.
- `reportNote.js` — transactional save shared by both flows: create → insert → on failure delete the just-created note and alert whether rollback succeeded. Existing notes are never touched.

### 2.7 `lib/utils/`
- `security.js` — `sanitizeInline` (newline collapse, control/bidi/invisible stripping, code-point-safe truncation), `escapeMarkdownInline` (Markdown/HTML neutralization incl. block-starter escaping), `stripDangerousHtml` (heuristic blocklist: control/bidi/invisible scrubbing first — preserving line feeds, which also collapses tab-obfuscated schemes — then paired dangerous elements with contents, standalone dangerous tags, `on…` attributes including the `<img/onerror>` slash form, dangerous `href`/`src`, inline Markdown `javascript:`/`vbscript:` URLs, and reference-style link definitions; benign prose angle brackets pass through; entity-encoded schemes remain out of scope), HTTPS/redirect guards.
- `markdown.js` — deterministic structured rendering (`### Topic`, intro, `- Qn:` / nested `- Hint:` / `- An:` groups matching the original Q/A shape), `countQuestionMarkers()` (infers the returned count from model-formatted Markdown for the plain flow), and the provenance footer (original `Topic:`/`Number of Questions:`/`When:` lines verbatim — stamp emitted unescaped — plus `Category:`/`Situation:` lines recording the full dropdown selection when a catalog topic was picked, a `Model:` line in both flows — the selected model for AI Report, the actual answering model (fallback annotated) for AI Report with Hints — and a `Questions Returned:` line whenever the *known* returned count differs from the request — a plain-flow marker count of `0` means unknown and omits the line).
- `coerce.js` — `normalizePromptResult` (array / label-keyed / primitive host answers; empty = cancellation) and `parseNumberOfQuestions` (fallback + clamp, including a clamped caller-supplied fallback).
- `datetime.js` — local `YYMMDD_HHMMSS` stamp and the original `Journaling_Questions_…` footer stamp.

### 2.8 `lib/api/index.js`
Barrel re-exporting the Amplenote wrappers, structured client, and plain-text transport for the feature modules. (The anp-30/35-style `generateContent`/`getApiKey` re-exports were trimmed during refactor — internals remain importable from their own modules.)

## 3. Error Handling & Failure Modes

| Stage | Failure | User-visible result |
| :--- | :--- | :--- |
| Key check | No/invalid `Gemini API Key` setting | Alert with setup guidance; prompt never shown |
| Prompt | Host throws / returns empty | “Could not read your journaling options” (+ sanitized detail); nothing sent |
| Prompt | User cancels | Cancellation alert (original wording); nothing sent |
| Generation | HTTP 401/403, 429, 5xx, network, timeout, blocked, empty, invalid JSON | Sanitized failure alert (structured flow retries/falls back first; plain flow single attempt); no note created |
| Generation | `finishReason: MAX_TOKENS` (partial output) | Failure alert (“hit the output token limit…”); the partial list is never saved |
| Generation | Model returns a different count than requested | Note saved; footer adds `Questions Returned:` and the completion alert names the shortfall instead of a plain “completed” |
| Prompt | Short/malformed answer set (host returned fewer values) | “Could not read your journaling options” alert; never silently randomizes a topic |
| Any | Host `alert` unavailable/rejects | Last-resort guard swallows the failure (no unhandled rejection) |
| Save | Insert fails after create | Empty note deleted (rollback reported in alert); navigation skipped |
| Open | Host rejects navigation (`false`) | “Saved, but could not be opened” alert; note content is intact |

Model output is never trusted as structure: structured fields are single-lined and capped before rendering, legacy Markdown passes the dangerous-HTML blocklist, and all interpolated topic/intro/question/footer text is escaped. Upstream error text is sanitized and capped (300 chars) before it can reach an alert.

## 4. Test Suite & Verification

12 Jest suites, **147 tests**, all passing (see [test report](test/journaling-ques.test.md); raw output in `test/journaling-ques.test.log`):

```
node --experimental-vm-modules node_modules/jest/bin/jest.js anp-36-journaling-ques/test --verbose
```

Coverage by module: constants (catalog, topics, resolvers incl. label mapping, both prompt builders incl. injection stripping and central clamping, token budget, completion message), security (sanitizers, blocklist incl. slash-handler/tab-scheme/reference-link regressions, HTTPS guards), coerce, datetime, markdown (rendering/footer regressions, returned-count line, `countQuestionMarkers`), Gemini REST (request shape incl. `redirect: "error"`, error mapping, `MAX_TOKENS` partial-output guard, retry/fallback incl. HTTP-504 vs timeout and deadline, structured normalization), plain transport, Amplenote wrappers (key handling incl. quote stripping, chunking, non-string guard, uuid guards, navigation), shared options (incl. incomplete-answer rejection), both feature flows end-to-end with mocked `app`/`fetch` (including count-mismatch reporting, rollback, fallback-label, and alert-unavailable guard cases), and the entry point (exactly the two AI-named options). Known gaps: no real-timer 45s-abort test (the deadline path is covered with a zero budget) and no live-network calls (all fetch traffic mocked).

Build: `node esbuild.js 36` from the repo root produces the IIFE bundle at `build/journaling-ques.compiled.js` (**41,946 bytes** at last build). This folder has its own `package.json` (`npm test`, `npm run build`). Format/lint from inside this folder (`prettier --write` at default width 80, `eslint` on entry + `lib/` + `test/`) — running Prettier from the repo root silently skips plugin files due to the root `.gitignore` (`/anp-*/`).
