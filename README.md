# Journaling Questions Plugin

Amplenote plugin (`anp-36-journaling-ques`) that generates journaling questions on a topic/situation you choose with Gemini, and writes them — with blank answer lines ready to fill in — into a new note tagged `-reports/-journal-ques`.

📦 **Install:** [Amplenote Plugins](https://www.amplenote.com/plugins/Nv6YyLZrSJH9KHeJSEW4SwxN) · 🎬 **Video:** [YouTube walkthrough](https://youtu.be/7EepRDaRXWs)

> Both actions are AI-generated and need a Gemini API key. **AI Report** keeps the original plain-text flow (the model formats its own Markdown). **AI Report with Hints** uses structured output: Gemini returns JSON fields and the plugin assembles the note itself, so the layout is identical across every model and each question carries a hint.
>
> **Security audit**: [SECURITY.md](SECURITY.md) · **Tests**: [test/journaling-ques.test.md](test/journaling-ques.test.md) · **Code**: [CODE_DOCUMENTATION.md](CODE_DOCUMENTATION.md) · **Design**: [DESIGN_PHILOSOPHY.md](DESIGN_PHILOSOPHY.md)

## Quick Start

1. Get a Gemini API key ([AI Studio](https://aistudio.google.com/app/apikey)).
2. Create the **Journaling Questions Plugin** note, add the metadata table in [Install](#install), and set your `Gemini API Key` there.
3. Paste [`build/journaling-ques.compiled.js`](build/journaling-ques.compiled.js) into a `javascript` code block in that note and enable it under **Account Settings → Plugins**.
4. Quick Search **AI Report with Hints**, pick a topic (or leave Random), choose how many questions — done. Full details: [Install](#install) and [Usage](#usage--how-the-prompts-work) below.

## Features

| Command | Type | What it does |
| :--- | :--- | :--- |
| **AI Report** | `appOption` | Asks for a model, topic, and number of questions; sends one plain-text prompt and writes the model's Markdown (questions + blank `A:` lines) into a new note titled with the topic. |
| **AI Report with Hints** | `appOption` | Asks for the same inputs; sends the request as tagged JSON, receives `{ intro, questions[] }` as structured JSON, and deterministically renders heading + intro + per-question hint/answer groups into a new note. |

Example **AI Report with Hints** output:

````markdown
### Loneliness

Writing about loneliness can surface what you miss and what would help.

- Q1: Who do you miss most?
  - Hint: Name one person.
- A1:

- Q2: When is it worst?
  - Hint: Evenings or mornings?

- A2:

> Topic: Loneliness.
> Category: Emotions.
> Situation: Missing someone close.
> Number of Questions: 5.
> When: Journaling_Questions_261211_143005
> Model: gemini-3.1-flash-lite.
````

**AI Report** output is the model's own Markdown (in the original `### Heading` / `- Q1: …?` / `- A1:` shape), followed by the same footer, including the `Model:` line naming the selected model.

## Configuration

The only configuration is the plugin-note setting below (prompt defaults — model, topic, question count — are listed under [Usage](#usage--how-the-prompts-work)).

| Setting | Required | Description |
| :--- | :--- | :--- |
| `Gemini API Key` | Yes, for both actions | Google AI Studio key ([get one](https://aistudio.google.com/app/apikey)). Stored only in your plugin note's settings and sent as an `x-goog-api-key` header to Google — never placed in a URL or logged. |

## Install

1. Create a note named **Journaling Questions Plugin**.
2. Add a metadata table at the very top of the note:

   | Field | Value |
   | :--- | :--- |
   | `name` | Journaling Questions |
   | `description` | AI-generated journaling questions on a chosen topic/situation |
   | `icon` | edit_note |
   | `setting` | Gemini API Key |

3. In that metadata/settings table, set your `Gemini API Key` value.
4. Add a single JavaScript code block (type `javascript`) and paste the contents of [`build/journaling-ques.compiled.js`](build/journaling-ques.compiled.js) into it.
5. Enable the plugin under **Account Settings → Plugins**, then find **AI Report** / **AI Report with Hints** via Quick Search.

## Usage — How the prompts work

Both actions ask the same four inputs, in this order:

1. **Gemini Model variants** — dropdown. Default: `Gemini 3.1 Flash Lite (15 RPM / 500 RPD) - Recommended`. Also available: Gemini 3.5 Flash Lite, Gemini 4 Hydrogen, Gemini 3.8 Flash, Gemini 3 Flash. Retired/legacy models are hidden. If the chosen model is overloaded or rate-limited, the **AI Report with Hints** flow automatically falls back to the Flash Lite chain and notes the fallback model in the footer; **AI Report** makes a single attempt with the chosen model.
2. **Topic to Journal About** — dropdown with `Random Topic`, 29 situation-based topics (short `Topic - Situation` labels, grouped by category in list order), and `Custom...`:
   - *Self-Reflection*: Self-Reflection, Self-Discovery, Values & Beliefs, Past Memories, Life Chapters
   - *Emotions*: Emotional Check-In, Loneliness, Anxiety & Overthinking, Grief & Loss, Anger & Frustration, Joy & Gratitude, Feeling Stuck, Stress & Burnout
   - *Relationships*: Love & Relationship, Family & Parents, Friendship & Connection, A Difficult Conversation, Boundaries
   - *Life Situations*: Work & Career, Money & Finances, Studies & Learning, Health & Body, Habits & Routine, A Big Decision, A New Beginning, An Ending, Future Goals & Dreams, A Difficult Day, End-of-Day Review
3. **Custom Topic (optional - overrides the dropdown)** — free text. When filled in, it overrides the dropdown selection (e.g. a specific situation you are in).
4. **Number of Question?** — free-text number, default `5`, clamped to 1–20. Blank or non-numeric input falls back to 5.

`Random Topic` (the default), an empty selection, or a bare `Custom...` resolves to a concrete topic picked at random. Cancelling the prompt aborts with a message and sends nothing.

What is sent to Gemini: only the chosen topic/situation and question count (with-hints flow: a compact JSON object in a `<journal_request>` tag; plain flow: the topic — plus its situation phrase when a dropdown topic was picked — in the prompt text). The plugin only *generates* questions — it never reads your notes or your answers.

Generated notes are titled with the resolved topic, tagged `-reports/-journal-ques`, and end with a provenance footer recording the full selection: topic, plus category and situation when a dropdown topic was picked (omitted for custom topics), number of questions, a `Journaling_Questions_YYMMDD_HHMMSS` stamp, and the model that answered (the selected model for **AI Report**; the actual, possibly fallback, model for **AI Report with Hints**). If writing the note fails, the empty note is rolled back (deleted) and the alert says whether cleanup succeeded.

**Counts are never silently truncated.** The requested count is always recorded. The output-token budget scales with the request (so a 20-question request is not truncated at a fixed 2K limit), and a response the model marks `MAX_TOKENS` is treated as a failure rather than written as a short note. If the model returns a different number of questions than requested, the footer records `Questions Returned:` and the completion alert tells you (e.g. "Gemini returned 3 of the 5 requested questions") instead of hiding it. This is always exact for **AI Report with Hints**; for **AI Report** the returned count is inferred from its `- Qn:` markers when present — if no markers are recognizable, no `Questions Returned:` line is printed rather than a false `0`. A host that echoes dropdown labels instead of values is normalized, so `Random Topic` still randomizes rather than becoming a literal note title.

`Random Topic` picks uniformly at random from the 29 catalog entries (`pickRandomJournalTopic`, injectable randomness for tests); it does not send a random word to the model.

## Technical Details

- **Entry point** `journaling-ques.js` is a thin orchestrator: it imports the two feature runners and exports the `appOption` object (`AI Report`, `AI Report with Hints`) only.
- **`lib/constants.js`** — anp-30-mirrored Gemini model catalog, the 29-topic dropdown data, prompt builders, and the structured-output schema (`{ intro, questions: [{ question, hint }] }`).
- **`lib/api/`** — the only modules besides the entry point that may touch `app.*` or the network: `amplenote.js` (settings key, prompt/alert, note create/insert/delete/navigate, chunked inserts), `gemini.js` (first-party REST client for `generativelanguage.googleapis.com/v1beta` with timeouts, retries, `redirect: "error"` + HTTPS/host-pinned response checks so the API-key header is never re-sent off-host, and structured-field normalization), and `geminiPlain.js` (single-attempt plain-text transport used by **AI Report**). No third-party runtime dependencies; both flows call the REST API directly.
- **`lib/features/`** — `journalReport.js` (AI Report) and `aiJournalQuestions.js` (AI Report with Hints) share `journalOptions.js` (prompt collection) and `reportNote.js` (transactional note save with rollback). Dangerous HTML (`<script>`, event handlers, `javascript:` URLs, …) is blocklist-stripped from legacy model Markdown before insert.
- **`lib/utils/`** — pure helpers: `security.js` (sanitizing/escaping, dangerous-HTML blocklist, HTTPS guards), `coerce.js` (prompt-result and count parsing), `datetime.js` (footer stamp), `markdown.js` (deterministic note rendering + footer).
- **Build**: from the repo root, `node esbuild.js 36` bundles the entry point and its `lib/` imports into `build/journaling-ques.compiled.js` (**41,946 bytes** at last build), wrapped as an IIFE that returns the plugin object for the Amplenote runtime. Copy that file's contents into the plugin note's JavaScript code block. This folder also has its own `package.json` (`npm test`, `npm run build`) mirroring the sibling plugins.
- **Tests**: `node --experimental-vm-modules node_modules/jest/bin/jest.js anp-36-journaling-ques/test` from the repo root — **12 suites, 147 tests, all passing** (see [test report](test/journaling-ques.test.md)). Run Prettier/ESLint from inside this plugin folder; the repo-root `.gitignore` (`/anp-*/`) otherwise makes Prettier silently skip plugin files.
- **Security**: see [SECURITY.md](SECURITY.md) for the audit, including the noted first-party-only network surface and the deferred dev-toolchain `glob`/Jest advisory (W4).

## API Reference & Documentation

- [CODE_DOCUMENTATION.md](CODE_DOCUMENTATION.md) — architecture, per-module specifications, error-handling/failure modes, and verification commands.
- [DESIGN_PHILOSOPHY.md](DESIGN_PHILOSOPHY.md) — why the two flows, structured rendering, situation dropdown, minimum-data sending, first-party transports, and documented deferrals are designed the way they are.
- [SECURITY.md](SECURITY.md) — security audit and remediation history.
- [test/journaling-ques.test.md](test/journaling-ques.test.md) — test report (12 suites, 147 tests); raw output in `test/journaling-ques.test.log`.
- [ds.md](ds.md) — code audit (bugs, edge cases, integrity, quality) and resolution status.
- [RELEASE_NOTES.md](RELEASE_NOTES.md) — version history and release highlights.
- [SOCIAL_MEDIA.md](SOCIAL_MEDIA.md) — announcement drafts per release; [youtube/PREP.md](youtube/PREP.md) — video packaging, TTS director prompt, and walkthrough script.

## Contributing & License

- **Build**: from the repo root, `node esbuild.js 36` regenerates `build/journaling-ques.compiled.js`.
- **Test**: from the repo root, `node --experimental-vm-modules node_modules/jest/bin/jest.js anp-36-journaling-ques/test` (147 tests). Add tests beside existing ones in `test/` for behaviour changes; never call the live Gemini API from tests (mock `fetch`).
- **Format/lint**: run Prettier (default width 80) and ESLint from inside this plugin folder — from the repo root, Prettier silently skips plugin files because of the root `.gitignore` (`/anp-*/`).
- **License**: GPL-3.0-or-later — see [LICENSE](LICENSE). `package.json` declares the same.
