# Release Notes — Journaling Questions (anp-36-journaling-ques)

## v0.0.26 (2026-12-11)

🎬 Walkthrough: https://youtu.be/7EepRDaRXWs · 📦 Install: https://www.amplenote.com/plugins/Nv6YyLZrSJH9KHeJSEW4SwxN

🚀 A full-interface audit & hardening release: counts you can trust, no silent truncation, and a key that can never leak off-host — verified end-to-end with 147 automated tests (up from 125).

### 🚀 New Features
- **Truthful question counts** — the footer always records the requested count and, when the model returns a different *known* number, adds a `Questions Returned:` line; the completion alert names the shortfall (e.g. "Gemini returned 3 of the 5 requested questions") instead of hiding it. For AI Report the count is inferred from its `- Qn:` markers; when none are recognizable the count stays honestly unknown rather than printing a false zero.
- **Per-plugin packaging** — added `package.json` (`npm test`, `npm run build`) and a full GPL-3.0-or-later `LICENSE`, mirroring the sibling plugins.

### ⚡ Improvements
- **Scaled output budget with a raised ceiling (8,192)** — a 20-question request (estimate 4,112 tokens) is no longer capped below its own estimate in either flow.
- **AI Report now shows progress status** (generating/saving) like AI Report with Hints, and both runners have a last-resort guard so a host whose alert service fails can never turn into an unhandled error.
- **Host-echoed dropdown labels are normalized** — if your host returns `Random Topic`, `Custom...`, or a `Topic - Situation` label instead of its value, Random still randomizes instead of becoming a literal note title.
- **Pasted API keys** — one matching pair of surrounding quotes is stripped automatically.

### 🐛 Bug Fixes
- **Silent truncation closed** — a partial answer marked `MAX_TOKENS` is now treated as a failure rather than saved as a short, complete-looking note.
- **API-key redirect leak** — requests use `redirect: "error"`, so the `x-goog-api-key` header can never be re-sent off-host by a followed redirect (host pin retained as a second check).
- **Blocklist bypasses** — `<img/onerror>` slash-separated handlers, tab-obfuscated `java\tscript:` schemes, and reference-style Markdown link definitions are now stripped/neutralized (control/bidi characters scrubbed first).
- **Timeout handling** — our own request timeout advances straight to the next model, while a genuine HTTP 504 keeps its same-model retries; a spent overall deadline stops both loops instead of walking every remaining model.
- **Silent randomization** — a malformed/short prompt answer set is now reported instead of quietly journaling about a random topic you didn't choose.
- **Central clamps** — question counts are clamped to 1–20 in the prompt builders (and for caller-supplied fallbacks), non-string note bodies are rejected before reaching the host, and a missing/non-finite footer count defaults instead of rendering `undefined`.

### 📚 Documentation
- **New `ds.md`** — the complete audit record: every finding (B/S/E/Q/D), your two questions answered (Random picks uniformly from the 29-topic catalog; requested-vs-returned counts), per-file changes, and deferred items.
- **README / CODE_DOCUMENTATION / DESIGN_PHILOSOPHY / SECURITY refreshed** — counts-never-truncated behavior, Audit #5 hardening table, W2 residual risk (entity-encoded schemes) stated honestly, all figures synced to **147 tests / 41,946 bytes**.
- **Independent verification pass** — every claim re-checked against code and tests; one integration bug found and fixed (false `Questions Returned: 0.` for marker-less plain bodies) with regression tests.

### 🏗️ Infrastructure & Maintenance
- **147 Jest tests (12 suites), all passing** — 22 new regression tests across the Gemini client, security blocklist, constants, markdown footer, options collection, and both flows.
- ESLint + Prettier clean; bundle rebuilt (41,946 bytes, IIFE-verified).
- Deferred (unchanged, documented): root dev-toolchain `npm audit` moderates (W4, monitored), entity-encoded URL schemes (heuristic blocklist), and the far-future two-digit-year stamp edge.
