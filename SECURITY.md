# Security Audit — Journaling Questions (anp-36-journaling-ques)
**Date**: 2026-12-11
**Auditor**: Agent

Scope: `journaling-ques.js`, `lib/` (13 modules), and `build/journaling-ques.compiled.js`. The compiled bundle mirrors the source findings below; line references are to source files.

## Remediation Update — 2026-12-11 (follow-up, user-approved fixes)
| Warning | Status |
|---------|--------|
| W1 third-party SDK import | ✅ Resolved — dynamic `esm.run` import removed; legacy plain-text flow migrated to the first-party REST client (`lib/api/geminiPlain.js` replaces `lib/api/geminiLegacy.js`, single attempt preserved). Zero `esm.run`/`@google/generative-ai`/`import(` references remain in source or bundle (grep-verified). |
| W2 verbatim model Markdown | ✅ Resolved — `stripDangerousHtml` blocklist (`lib/utils/security.js`) applied to legacy model output in `lib/features/journalReport.js`: paired dangerous elements removed with contents, standalone dangerous tags dropped, `on…` handler attributes stripped, dangerous `href`/`src` and Markdown `javascript:`/`vbscript:` URLs neutralized. Heuristic, not an HTML parser; ordinary Markdown/prose angle brackets pass through. |
| W3 safety categories | ✅ Resolved — both flows now send the shared 4-category `GEMINI_SAFETY_SETTINGS` at `BLOCK_LOW_AND_ABOVE` via REST. |
| W4 root `npm audit` moderates | ⏸️ Deferred & monitored (user decision, 2026-12-11) — all 19 entries trace to one advisory (`glob ≤14.0.5` ignore-pattern bypass under braced `root`/`cwd` paths; Jest 29 is the carrier, installed `glob@7.2.3`). Dev/test-toolchain only: nothing ships in plugin bundles, and exploitation needs a braced checkout path plus local code execution, so practical risk is near-zero. Non-force `npm audit fix` resolved 0 of 19 and its lockfile churn was reverted; `--force` was explicitly rejected after audit reported it would downgrade to `jest@25.0.0`, likely breaking all plugin test suites. Toolchain re-verified (anp-30 Jest suite: 179/179 pass). Re-open triggers: a high/critical advisory in build-time deps (e.g. esbuild), Node/toolchain incompatibility, CI running tests from untrusted paths, a clean-audit compliance gate, or scheduling the planned Jest 30 upgrade (jest 30.5.2 / `@jest/core@30` uses glob 15.0.3; ts-jest peers already allow `^29 \|\| ^30`). |

Updated posture after remediation: 🔴 Critical 0 · 🟡 Warning 1 accepted/deferred (W4, dev-toolchain only, monitored per triggers above) · bundle rebuilt 37,705 bytes, ESLint clean, mocked-REST + integration checks pass (key only in `x-goog-api-key` header, script payload stripped before note insert).

## Summary (original audit)
| Severity  | Count |
|-----------|-------|
| 🔴 Critical | 0 |
| 🟡 Warning  | 4 |
| 🟢 Passed   | 12 |

## Findings

### 🔴 Critical
- None.

### 🟡 Warning
- **Unpinned third-party code execution (legacy "AI Report" flow)** — `lib/api/geminiLegacy.js` dynamically imports `https://esm.run/@google/generative-ai` (`lib/constants.js`, `GEMINI_SDK_URL`) at runtime. The URL is unversioned, so whatever esm.run serves executes inside the plugin context and receives the user's Gemini API key (passed to the SDK constructor). The host is HTTPS and the library is Google's official SDK, which is why this is a Warning rather than Critical. Options requiring a user decision: pin a versioned SDK URL, switch the legacy flow to the first-party REST client (`lib/api/gemini.js`), or vendor the SDK. Not auto-fixed.
- **Legacy model Markdown inserted verbatim** — `lib/features/journalReport.js` writes the model's response body into the note unsanitized (only the appended footer is escaped), preserving the original plugin's behaviour. Model output influenced by the user-supplied custom topic could therefore contain arbitrary Markdown/HTML constructs in the user's own note. The structured flow does not have this issue (all fields are sanitized/escaped). Self-directed impact only. Not auto-fixed (behaviour change).
- **Weaker safety settings in the legacy flow** — the SDK flow applies 2 harm categories (harassment, hate speech) preserved from the original plugin, vs. 4 in the structured REST flow (`lib/constants.js`, `GEMINI_SAFETY_SETTINGS`). Intentional preservation; flagged for awareness.
- **Root dependency advisories (dev-only)** — `npm audit` at the repo root reports 19 moderate vulnerabilities (Jest/Babel/`glob` test toolchain transitive deps), 0 high, 0 critical. These are build/test-time dependencies of the monorepo, not shipped in this plugin's bundle (the plugin has no `package.json` and bundles no runtime dependencies). `npm audit fix --force` was not run (out of plugin scope; breaking changes). User decision.

### 🟢 Passed
- No hardcoded secrets: scans for quoted 20+/32+ character credential-shaped strings are clean across source and compiled bundle. The Gemini API key is read only from `app.settings["Gemini API Key"]` (`lib/api/amplenote.js`, type-checked and trimmed), never embedded in code.
- API key handling: sent only as the `x-goog-api-key` request header over HTTPS to `generativelanguage.googleapis.com` (`lib/api/gemini.js`); never placed in a URL, and there are no `console.*` calls in the source that could log it.
- No `eval(`, `Function(`, `document.write`, `innerHTML`, `outerHTML`, or `insertAdjacentHTML` anywhere in source or bundle.
- No `http://` URLs; all outbound calls use HTTPS.
- Markdown/HTML injection from model and user text is neutralized in the structured flow: `sanitizeInline` (newline collapsing, length caps, control/bidi/invisible character stripping) plus `escapeMarkdownInline` on headings, intro, questions, hints, and footer values (`lib/utils/markdown.js`, `lib/utils/security.js`, `lib/api/gemini.js`).
- Prompt-injection hardening: user text has angle brackets stripped before entering tagged prompt blocks, the structured request is sent as JSON inside `<journal_request>` with a treat-as-data instruction (`lib/constants.js`), dropdown selections are validated against the topic/model catalogs, and the custom topic is capped at 120 characters (`lib/constants.js`, `lib/features/journalOptions.js`).
- Transport security: pre-flight HTTPS URL assertion, post-response redirect/host pinning to `generativelanguage.googleapis.com`, `encodeURIComponent` on the model id in the request path and on the note UUID in navigation URLs, and abort/body-read timeouts (`lib/api/gemini.js`, `lib/api/amplenote.js`, `lib/utils/security.js`).
- Error text shown to the user is sanitized and capped (300 chars) before alerting, so upstream error payloads cannot inject markup into dialogs (`describeError` in `lib/api/gemini.js`, `alertFailure` in `lib/api/amplenote.js`).
- Note titles are safe: the title is the resolved topic, which is single-line sanitized and length-capped before reaching `app.createNote`.
- Structured model output is validated before use: JSON parsing with fence stripping, per-field length caps, empty-question filtering, non-empty `questions` requirement, and slicing to the user-requested count (`lib/api/gemini.js`, `lib/features/aiJournalQuestions.js`).
- Dependency audit: `npm audit` at the repo root shows 0 high and 0 critical vulnerabilities (19 moderate in the dev/test toolchain reported as a Warning above); the plugin bundle itself contains no vendored third-party runtime code besides the flagged dynamic import.
- Note-write integrity: generated notes are rolled back (deleted) if content insertion fails, and note UUIDs are validated before insert/delete/navigate calls (`lib/features/reportNote.js`, `lib/api/amplenote.js`).
