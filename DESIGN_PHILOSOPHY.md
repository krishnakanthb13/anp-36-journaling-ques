# Design Philosophy: Journaling Questions

## 1. Core Principles

### 1.1 The Model Should Not Own the Layout
The original plugin asked the model to format its own Markdown, so every model produced a differently-shaped note. The structured flow inverts that: the model returns fields (`intro`, `questions[]` with `question`/`hint`), and the plugin renders the note deterministically. The layout is now identical across models, hints exist by construction, and model text can be sanitized field-by-field before it touches the note. The plain flow remains as the preserved original behaviour — a deliberate exception, not the direction of travel.

### 1.2 Two AI Doors, One Set of Inputs
Both options are AI-generated, so both names carry “AI”. What differs is the contract: **AI Report** keeps the original single-attempt, model-formatted flow for anyone who preferred it; **AI Report with Hints** is the anp-30-style structured pipeline with retries, fallback models, and owned rendering. Sharing one prompt (same model catalog, topic dropdown, and count parsing via `journalOptions.js`) means the two flows differ *only* in generation/rendering — a user switching doors changes nothing about what they were asked.

### 1.3 Situations, Not Just Topics
A topic label alone (“Loneliness”) underspecifies a good journaling session. Each of the 29 dropdown entries therefore pairs a topic with a *situation sentence* (“Missing someone close or feeling disconnected”), shown in the dropdown and sent to the structured flow so questions fit the scenario, not just the noun. `Random Topic` and a custom-topic override remain as escape hatches — serendipity and specificity both stay one click away, but the default path is guided.

### 1.4 Send the Minimum
Journaling is personal, so the plugin sends the least data that can still produce useful questions: topic, situation, and count. It never reads the user’s notes, never sends answers (it only generates questions), and the API key travels only as an HTTPS header to Google. The consent-heavy patterns other plugins need (sending note bodies) simply don’t arise here.

### 1.5 First-Party Transports Only
The original plugin dynamically imported an unpinned third-party SDK from a CDN at runtime, handing remote code the user’s API key. That was replaced with the first-party REST client already used by the structured flow: pinned endpoints, host-pinned redirect checks, sanitized errors, controlled retries. Security remediation, not preference — remote code execution should never be a runtime dependency of a plugin that holds credentials. (See `SECURITY.md`, W1.)

### 1.6 Failures Must Never Be Silent
The original flow logged errors to the console and fired generation off un-awaited, so failures were invisible. Now every stage reports: missing key, prompt failure, generation failure, save failure (with rollback of the orphaned empty note), and navigation failure are all distinct, sanitized alerts. An empty model response is a failure, never a footer-only “successful” note. A partial answer marked `MAX_TOKENS` is a failure too, so truncation cannot masquerade as a complete note. When the model returns fewer questions than requested, the note records both the requested and returned counts and the completion alert names the shortfall — the user’s request and the model’s output are both captured, and the gap is surfaced, never hidden. (In the plain flow the returned count is inferred from `- Qn:` markers; when none are recognizable the count is honestly unknown and no line is printed, rather than a false zero.) Fallback models are labelled in the footer (`fallback from …`) instead of silently substituted. A last-resort guard ensures a host whose `alert` rejects still cannot produce an unhandled action rejection.

### 1.7 Trust the Provider, but Not the Bytes
Model output and user-typed topics are treated as untrusted text throughout: single-line collapsing and length caps, Markdown/HTML escaping at every interpolation point, angle-bracket stripping so custom topics cannot break out of the tagged prompt, catalog validation of dropdown values, and a dangerous-HTML blocklist on the legacy flow’s verbatim Markdown. The note’s structure is ours; the model only ever supplies content.

### 1.8 Deferred Debt, Documented
Not every wart gets fixed immediately — it gets *recorded*. The repo-wide Jest/`glob` moderate advisories (W4 in `SECURITY.md`) are deferred with explicit re-open triggers rather than force-upgraded, because the suggested force-fix downgrades Jest 29→25 and would break every plugin’s test workflow to fix a dev-only, near-zero-exposure advisory. Likewise the legacy flow’s preserved prompt wording and single-attempt semantics are intentional backward compatibility, documented as such in code and here. Documented deferral beats silent drift.
