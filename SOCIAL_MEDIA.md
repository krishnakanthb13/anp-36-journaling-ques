# Social Media Drafts — Journaling Questions (anp-36-journaling-ques)

Announcements are prepended newest-first. Plain-text sections contain no Markdown unless noted.

## Released: Journaling Questions v0.0.26 (2026-12-11)

### LinkedIn

```text
Released: Journaling Questions v0.0.26 📓✨

Journaling only works when the prompts actually show up — all of them. This release of my Amplenote plugin turns a full code audit into fixes you can feel:

• Counts you can trust: the note always records how many questions you asked for, and if the AI returns fewer, the footer and the completion message say so plainly ("Gemini returned 3 of the 5 requested questions") instead of pretending everything is fine.

• No more silent truncation: partial answers that hit the output limit are treated as failures, never saved as short, complete-looking notes. The token budget now scales with your request (up to 20 questions).

• Your API key stays put: requests refuse to follow redirects, so the key header can never be re-sent to a third-party host. Dangerous HTML in model output is stripped more thoroughly too — including sneaky variants like <img/onerror> and tab-obfuscated javascript: links.

• Random means random: if your app echoes dropdown labels instead of values, "Random Topic" still picks a real topic from the 29-entry catalog instead of becoming a literal note title.

Two flows, both AI-generated: AI Report (the original plain-text flow) and AI Report with Hints (structured JSON rendered into a consistent layout, each question with its own hint). Every claim is backed by 147 automated tests, up from 125 — including the bug my own verification pass caught (a false "returned 0" line), now fixed and locked in with regression tests.

Open source under GPL-3.0-or-later. Code and docs: https://github.com/krishnakanthb13/anp-36-journaling-ques
🎬 Watch the walkthrough: https://youtu.be/7EepRDaRXWs

#OpenSource #Dev #Update #Amplenote #PKM #AI #Journaling
```

### Twitter/X

```text
Released: Journaling Questions v0.0.26 📓✨

Requested vs returned counts recorded, no silent truncation, your key never leaves its host. 147 tests, GPL-3.0. 🎬 https://youtu.be/7EepRDaRXWs

https://github.com/krishnakanthb13/anp-36-journaling-ques

#OpenSource #Amplenote #PKM
```

### Bluesky

```text
Released: Journaling Questions v0.0.26 📓✨

AI journaling prompts for Amplenote — truthful counts, truncation as failure, a key that can't leak via redirects. 147 tests. 🎬 https://youtu.be/7EepRDaRXWs

github.com/krishnakanthb13/anp-36-journaling-ques

#OpenSource #Amplenote #PKM
```

### Mastodon

```text
Released: Journaling Questions v0.0.26 📓✨

My Amplenote plugin generating journaling questions with Gemini just got a full hardening release: honest counts in every note, partial answers rejected, redirects refused so the key never re-sends off-host, "Random Topic" that always randomizes.

147 tests, GPL-3.0-or-later: https://github.com/krishnakanthb13/anp-36-journaling-ques 🎬 https://youtu.be/7EepRDaRXWs

#OpenSource #Amplenote #PKM #Journaling
```

### Reddit

**Suggested title:** I audited my AI journaling plugin and fixed the ways it could silently lie to you (Amplenote + Gemini)

**Suggested subreddits:** r/Amplenote, r/PKM, r/NoteTaking, r/Productivity, r/javascript, r/SideProject

```markdown
I built an Amplenote plugin that generates journaling questions with Gemini — two flows: a plain-text "AI Report" (model formats its own Markdown) and "AI Report with Hints" (structured JSON in, deterministic layout out, every question with a hint). You pick a model, one of 29 situation-based topics (or Random / Custom), and how many questions (5 default, clamped 1–20). It writes a topic-titled, tagged note with blank answer lines and a provenance footer.

This release (v0.0.26) came from a full audit of my own code, and the interesting part is how many fixes are about *honesty* rather than features:

**The plugin could silently short-change you.** If the model returned 3 questions for a 5-question request, the note just… looked complete. Now the footer always records the requested count and adds `Questions Returned: 3.` on a known mismatch, and the completion alert says "Gemini returned 3 of the 5 requested questions." Relatedly, a response the model flags as MAX_TOKENS (partial output) used to be accepted if any text came back — now it's a failure, never a short note wearing a complete note's clothes. The output-token budget also scales with the count now (ceiling raised so a 20-question request isn't capped below its own estimate).

**My verification pass caught a bug in the audit fix itself** — which felt very on-theme. For the plain flow I infer the returned count from `- Qn:` markers; when no markers are recognizable the count is 0 = "unknown". The completion alert handled that correctly, but the footer printed a false `Questions Returned: 0.` — technically recording a lie. One-line guard (`> 0`), two regression tests (footer unit + end-to-end marker-less body), fixed.

**Security details that mattered:** the fetch used to follow redirects, which can re-send custom headers (my `x-goog-api-key`) to a redirect target before any host check runs. Now `redirect: "error"` kills that class entirely, with the host pin kept as defense-in-depth. The HTML blocklist for model Markdown also had bypasses: `<img/onerror>` (slash separator), `java<TAB>script:` obfuscation (fixed by scrubbing control/bidi chars first, preserving line feeds), and reference-style link definitions `[ref]: javascript:` which inline-link guards don't cover.

**Small-but-real:** if the host echoes dropdown *labels* instead of values, "Random Topic" used to become a literal note titled "Random Topic" — labels are mapped back first now. A short/malformed prompt answer set used to silently degrade to a random topic; now it surfaces an error. And a transient HTTP 504 keeps its same-model retries, while our own abort timeout (also 504-shaped) skips straight to the fallback model.

Everything is covered by 147 Jest tests (12 suites, mocked fetch/app), ESLint/Prettier clean, GPL-3.0-or-later, with the full audit in `ds.md` in the repo — including what's deliberately deferred.

Repo: https://github.com/krishnakanthb13/anp-36-journaling-ques
Video walkthrough: https://youtu.be/7EepRDaRXWs

Happy to answer questions about the structured-output flow vs plain-text tradeoffs, or why I kept both doors when they share the same inputs.
```
