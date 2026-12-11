# YouTube Video Preparation (PREP.md)

This document contains packaging metadata and a walkthrough script to assist in producing a video for the **Journaling Questions Plugin** (v0.0.26) in Amplenote.

🎬 **Video:** https://youtu.be/7EepRDaRXWs · 📦 **Install:** https://www.amplenote.com/plugins/Nv6YyLZrSJH9KHeJSEW4SwxN

---

## 1. Packaging Metadata

### Title Options
*   **Option A (Clear & Direct):** How to Use the Journaling Questions Plugin in Amplenote
*   **Option B (Benefit-driven):** Never Stare at a Blank Page Again: AI Journaling Prompts with Hints in Amplenote

### Thumbnail Plan
- **Background:** Use Amplenote's dark mode color (#1E1E1E) as the solid background color.
- **Text Formatting:**
  - **"AMPLENOTE PLUGIN:"** must be uppercase, using a vibrant Amplenote blue (#007AFF) or bold accent color, aligned to the center.
  - The **JOURNALING QUESTIONS** plugin name should be placed immediately below it in stark white, extra-large, bold typography.
- **Visual/Icon:** Place the official Amplenote logo/icon in the bottom right corner of the thumbnail.

### Description

📓 COMPLETE GUIDE TO THE JOURNALING QUESTIONS PLUGIN FOR AMPLENOTE

A straightforward, fact-based walkthrough of the Journaling Questions plugin for Amplenote. In this video, we cover both AI actions — the original plain-text **AI Report** and **AI Report with Hints**, which adds a helpful hint to every question — plus the 29 situation-based topics, Random and Custom topics, the question count, and the honest footer that records exactly what you asked for and what the AI returned.

Whether you journal daily, reflect after hard days, or simply want a thoughtful prompt when your mind goes blank, this plugin turns a topic and a number into a ready-to-answer note in seconds.

🔗 ESSENTIAL LINKS & RESOURCES
* Install (Amplenote Plugins): https://www.amplenote.com/plugins/Nv6YyLZrSJH9KHeJSEW4SwxN
* Watch the Walkthrough: https://youtu.be/7EepRDaRXWs
* GitHub Repo: https://github.com/krishnakanthb13/anp-36-journaling-ques
* Try Amplenote (Sign Up): https://www.amplenote.com/signup?ref=7JGSMI4H0
* Explore My Amplenote Plugins: https://krishnakanthb13.github.io/A/
* Alternative Plugins Page: https://public.amplenote.com/Y3dy91/krishna-plugins
* Browse Official Amplenote Plugins: https://www.amplenote.com/plugins
* Support My Work & Development: https://krishnakanthb13.github.io/S/

🕒 VIDEO TIMESTAMPS
0:00 - Introduction & Overview
0:34 - Settings & Configuration (Your Gemini API Key)
1:03 - The Four Prompts: Model, Topic, Custom Topic, Number
2:00 - AI Report: The Original Plain-Text Flow
2:33 - AI Report with Hints: Hints for Every Question
3:08 - The Footer: Topic, Selection, Count, and Model
3:30 - Honest Counts: When the AI Returns Fewer Questions
4:00 - Wrap-Up

📋 FEATURE BREAKDOWN

AI REPORT
* Original Plain-Text Flow: One prompt to your chosen model; the AI writes the questions and blank answer lines in its own Markdown layout.
* Single Chosen Model: Uses exactly the model you picked, in a single attempt.

AI REPORT WITH HINTS
* Hint for Every Question: Each question comes with a short hint to help you start answering.
* Consistent Layout: The note is assembled the same way every time — heading, short introduction, then question, hint, and a blank answer line.
* Automatic Steady Fallback: If your chosen model is busy or unavailable, the plugin tries a steadier model and labels it in the footer.

TOPIC SELECTION
* Random Topic: Picks one of the 29 catalog topics at random — the default when you leave the selection as is.
* 29 Situation Topics: Short, specific situations grouped into Self-Reflection, Emotions, Relationships, and Life Situations.
* Custom Topic: Type your own topic and it overrides the dropdown selection.

QUESTION COUNT & HONEST COUNTS
* Number of Questions: Default 5, adjustable from 1 to 20.
* Questions Returned: If the AI returns a different number than requested, the footer records it and the completion message tells you — nothing is silently cut short.
* No Fake Completes: A response cut off by the AI's output limit is reported as a failure instead of being saved as a short note.

PROVENANCE FOOTER
* Full Selection Recorded: Topic, plus category and situation for catalog picks, the number requested, a date-time stamp, and the model that answered.

#Amplenote #PKM #Productivity #Journaling #NoteTaking #SelfReflection #AI #OpenSource

---

## 2. Gemini 3.8 Flash TTS Director Prompt

Use this complete prompt block directly in **Google AI Studio** (Speech / Audio generation workspace) or via the **Gemini API** using `gemini-3.8-flash-tts` or `gemini-3.8-flash-lite-tts`:

```text
AUDIO PROFILE:
Voice: Professional, friendly software developer and educator; clear, neutral American accent; calm, articulate, and engaging cadence.

SCENE:
Setting: Quiet recording studio, close-mic screencast narration with clean room tone and zero echo.

DIRECTOR'S NOTES:
Keep delivery conversational, factual, and unhurried — no hype. Pause naturally between feature sections with the angle-bracket pause tags in the transcript. Pronounce the letters "A-I" for AI and "A-P-I" for API. Say "Markdown" as the formatting language of the note. Do not read brackets, asterisks, or markdown symbols aloud.

TRANSCRIPT:
[warmly] Hello everyone, and welcome back. In this video, we are doing a complete walkthrough of the Journaling Questions plugin for Amplenote. If you journal regularly, or if you have ever opened a blank note and not known where to start, this plugin is for you. It asks you for a topic and a number, and then writes thoughtful journaling questions into a brand new note, with blank answer lines ready for you to fill in. Let's look at how it works, starting with the one setting you need to provide.

<long pause>

The plugin has a single setting: your Gemini A-P-I key. You paste your key from Google A-I Studio into the plugin note, and the plugin sends it only to Google, only as part of the request to generate your questions. It never reads your existing notes, and it never reads your answers. Everything else — the model, the topic, and the number of questions — is chosen fresh in a short prompt each time you run one of the two actions, A-I Report, and A-I Report with Hints.

<long pause>

Let's walk through those four prompt choices. First, the Gemini model. The default is Gemini three point one Flash Lite, marked as recommended, and there are a few other current models to choose from. Retired models are hidden, so you cannot accidentally pick one that no longer works. Second, the topic dropdown. The default is Random Topic, which picks one topic at random from a catalog of twenty nine situations. The catalog is grouped into four areas: Self-Reflection, Emotions, Relationships, and Life Situations. Each entry is a short, specific situation — for example, Loneliness, described as missing someone close. Third, there is an optional custom topic field. If you type something there, it overrides the dropdown completely, which is perfect for a specific situation you are living through right now. And fourth, the number of questions. The default is five, and you can ask for anywhere from one to twenty.

<long pause>

Now let's run the first action, A-I Report. This is the original flow. You answer the four prompts, the plugin sends a single plain-text request to the model you chose, and the model writes the questions in its own Markdown formatting, with headings and blank answer lines. The result is a new note, titled with your topic, tagged so you can find all your journaling reports together, and ready for you to answer. The layout is whatever the model produces, which makes this flow feel the most like a conversation with the A-I.

<long pause>

Next, A-I Report with Hints. You answer the same four prompts, but this time the A-I sends back the pieces separately — a short introduction, and a list of questions, each with its own hint. The plugin then assembles the note itself, so the layout is identical every single time, no matter which model answered. Under every question you will find a hint, like "Name one person," to help you get started, followed by a blank answer line. And if the model you picked is busy or rate-limited, the plugin automatically tries a steadier model and honestly labels that in the note's footer.

<long pause>

Let's look at the end of the generated note, because this plugin is unusually honest about its own work. Every note ends with a small footer recording your full selection: the topic, plus the category and situation when you picked from the catalog, the number of questions you asked for, a date and time stamp, and the name of the model that actually answered. And here is the part I appreciate most. If the A-I returns fewer questions than you asked for, the footer adds a line recording how many actually came back, and the completion message tells you, for example, that Gemini returned three of the five requested questions. Nothing is silently cut short. In the plain A-I Report flow the returned count is read from the question markers, and if none can be recognized, no count line is printed at all — unknown is shown as unknown, never as a fake zero.

<long pause>

That covers the Journaling Questions plugin. Two A-I actions, twenty nine situations plus Random and Custom topics, hints on every question in the second flow, and a footer that tells you exactly what was asked, what came back, and which model answered. The repository link and the full documentation are in the description below. Thanks for watching, and happy journaling!
```

---

## 3. Walkthrough Script (Fact-Based & User-Focused)

### **Introduction & Overview**
> **Speaker**: "Hello everyone, and welcome back. In this video, we are doing a complete walkthrough of the Journaling Questions plugin for Amplenote. If you journal regularly, or if you have ever opened a blank note and not known where to start, this plugin is for you. It asks you for a topic and a number, and then writes thoughtful journaling questions into a brand new note, with blank answer lines ready for you to fill in. Let's look at how it works, starting with the one setting you need to provide."
>
> **TL;DR:** Two AI actions — **AI Report** and **AI Report with Hints** — turn a topic + a number into a ready-to-answer journaling note.

---

### **Settings & Configuration Overview**
> **Speaker**: "The plugin has a single setting: your Gemini API key. You paste your key from Google AI Studio into the plugin note, and the plugin sends it only to Google, only as part of the request to generate your questions. It never reads your existing notes, and it never reads your answers. Everything else — the model, the topic, and the number of questions — is chosen fresh in a short prompt each time you run one of the two actions, AI Report and AI Report with Hints."
>
> **TL;DR Options:**
> - **Gemini API Key** (only setting, required): Stored in your plugin note; sent to Google as a request header; never placed in a URL or logged.

---

### **The Four Prompts: Model, Topic, Custom Topic, Number**
> **Speaker**: "Let's walk through those four prompt choices. First, the Gemini model. The default is Gemini 3.1 Flash Lite, marked as recommended, and there are a few other current models to choose from. Retired models are hidden, so you cannot accidentally pick one that no longer works. Second, the topic dropdown. The default is Random Topic, which picks one topic at random from a catalog of twenty-nine situations. The catalog is grouped into four areas: Self-Reflection, Emotions, Relationships, and Life Situations. Each entry is a short, specific situation — for example, Loneliness, described as missing someone close. Third, there is an optional custom topic field. If you type something there, it overrides the dropdown completely, which is perfect for a specific situation you are living through right now. And fourth, the number of questions. The default is five, and you can ask for anywhere from one to twenty."
>
> **TL;DR Options:**
> - **Model**: Defaults to Gemini 3.1 Flash Lite (Recommended); retired models are hidden from the list.
> - **Topic dropdown**: `Random Topic` (default), 29 situation topics in 4 categories, or `Custom...`.
> - **Custom Topic**: Optional free text; when filled in, it overrides the dropdown.
> - **Number of Questions**: Default 5, clamped to 1–20; blank or non-numeric falls back to 5.

---

### **AI Report: The Original Plain-Text Flow**
> **Speaker**: "Now let's run the first action, AI Report. This is the original flow. You answer the four prompts, the plugin sends a single plain-text request to the model you chose, and the model writes the questions in its own Markdown formatting, with headings and blank answer lines. The result is a new note, titled with your topic, tagged so you can find all your journaling reports together, and ready for you to answer. The layout is whatever the model produces, which makes this flow feel the most like a conversation with the AI."
>
> **TL;DR:** Model-formatted note, exactly one attempt with the model you selected.

---

### **AI Report with Hints: Hints for Every Question**
> **Speaker**: "Next, AI Report with Hints. You answer the same four prompts, but this time the AI sends back the pieces separately — a short introduction, and a list of questions, each with its own hint. The plugin then assembles the note itself, so the layout is identical every single time, no matter which model answered. Under every question you will find a hint, like 'Name one person,' to help you get started, followed by a blank answer line. And if the model you picked is busy or rate-limited, the plugin automatically tries a steadier model and honestly labels that in the note's footer."
>
> **TL;DR Options:**
> - **Hint per question**: A short starter hint under every question.
> - **Consistent layout**: Heading + introduction + question/hint/answer groups, identical across models.
> - **Automatic fallback**: Busy or unavailable chosen model → steadier model, labelled in the footer.

---

### **The Footer & Honest Counts**
> **Speaker**: "Let's look at the end of the generated note, because this plugin is unusually honest about its own work. Every note ends with a small footer recording your full selection: the topic, plus the category and situation when you picked from the catalog, the number of questions you asked for, a date and time stamp, and the name of the model that actually answered. And here is the part I appreciate most. If the AI returns fewer questions than you asked for, the footer adds a line recording how many actually came back, and the completion message tells you, for example, that Gemini returned three of the five requested questions. Nothing is silently cut short. In the plain AI Report flow the returned count is read from the question markers, and if none can be recognized, no count line is printed at all — unknown is shown as unknown, never as a fake zero."
>
> **TL;DR Options:**
> - **Footer**: Topic, Category + Situation (catalog picks), Number of Questions, timestamp, Model.
> - **Questions Returned**: Recorded only on a known mismatch; the completion alert names the shortfall.
> - **No fake completes**: A response cut off at the AI's output limit is reported as a failure, not saved as a short note.

---

### **Conclusion & Wrap-Up**
> **Speaker**: "That covers the Journaling Questions plugin. Two AI actions, twenty-nine situations plus Random and Custom topics, hints on every question in the second flow, and a footer that tells you exactly what was asked, what came back, and which model answered. The repository link and the full documentation are in the description below. Thanks for watching, and happy journaling!"
>
> **TL;DR:** Pick a topic (or Random/Custom), pick a number, answer the questions — and trust the footer to tell you the whole story.

---

## 4. (Optional) Maintainer Code Walkthrough

For a separate developer-focused video or section — never mixed into the user walkthrough above:

- **Entry & flows:** `journaling-ques.js` exports exactly two `appOption`s — `AI Report` (`lib/features/journalReport.js`, model-formatted Markdown, single attempt) and `AI Report with Hints` (`lib/features/aiJournalQuestions.js`, structured `{ intro, questions[] }` rendered deterministically by `lib/utils/markdown.js`).
- **Shared pieces:** `journalOptions.js` (prompt collection, incomplete-answer rejection), `reportNote.js` (transactional create → insert → rollback-on-failure), `lib/api/gemini.js` (first-party REST: `redirect: "error"`, MAX_TOKENS rejection, timeout-tagged fallback vs. genuine-504 retries, deadline cutoff), `lib/api/geminiPlain.js` (single-attempt plain transport), `lib/constants.js` (anp-30 model catalog, 29 topics, shared scaled token budget 2,048→8,192, host-label normalization), `lib/utils/security.js` (dangerous-HTML blocklist incl. slash handlers, control-char scrub, reference-link neutralization).
- **Count integrity:** `countQuestionMarkers` + footer `Questions Returned:` (known mismatches only; `0` = unknown, false-zero regression locked by tests), `buildCompletionMessage` shortfall alerts.
- **Verification story:** 147 Jest tests / 12 suites (mocked `app`/`fetch`, no live calls), ESLint + Prettier clean, bundle 41,946 bytes IIFE; audit trail in `ds.md`, posture in `SECURITY.md`, rationale in `DESIGN_PHILOSOPHY.md`.
- **Suggested demo beats:** marker-less plain body (unknown count stays unprinted), MAX_TOKENS partial (rejected, not saved), host-echoed `Random Topic` label (still randomizes), busy-model fallback (footer labels the answering model).
