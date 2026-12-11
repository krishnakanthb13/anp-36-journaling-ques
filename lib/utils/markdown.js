/**
 * @file markdown.js
 * @description Pure markdown builders for generated journaling notes. The layout is
 * owned here, not by the model, so it stays consistent across models and runs.
 * No app.* calls.
 */

import { DEFAULT_NUMBER_OF_QUESTIONS, DEFAULT_TOPIC } from "../constants.js";
import { escapeMarkdownInline, trimText } from "./security.js";

/**
 * Renders the "AI Report with Hints" body from the model fields: the topic
 * heading, the framing intro, then one Q/Hint/A group per question. The
 * Q/A shape (`- Q1: ...` / `- A1:`) matches the original plugin's output.
 *
 * @param {object} params - Render parameters.
 * @param {string} params.intro - Framing sentences returned by the model.
 * @param {Array<{ question: string, hint: string }>} params.questions - Normalized questions.
 * @param {string} params.topic - Topic used for the heading.
 * @returns {string} - The rendered note body.
 */
export function renderAiJournalQuestions({ intro, questions, topic }) {
  const heading = escapeMarkdownInline(trimText(topic) || DEFAULT_TOPIC);
  const safeIntro = escapeMarkdownInline(trimText(intro));
  const items = (Array.isArray(questions) ? questions : [])
    .map((item) => ({
      question: escapeMarkdownInline(trimText(item?.question)),
      hint: escapeMarkdownInline(trimText(item?.hint)),
    }))
    .filter((item) => item.question);

  const blocks = items.map((item, index) => {
    const lines = [`- Q${index + 1}: ${item.question}`];
    if (item.hint) lines.push(`  - Hint: ${item.hint}`);
    lines.push(`- A${index + 1}:`);
    return lines.join("\n");
  });

  const sections = [`### ${heading}`];
  if (safeIntro) sections.push(safeIntro);
  if (blocks.length) sections.push(blocks.join("\n\n"));

  return sections.join("\n\n");
}

/**
 * Counts question markers such as `- Q1:`, `* Q2.` or `- Q3)` in model-formatted
 * Markdown. Used by the plain "AI Report" flow, where the model owns the layout,
 * to detect a returned count that differs from the request. Returns 0 when the
 * markers cannot be recognized, so callers can skip the mismatch check rather
 * than raise a false alarm.
 *
 * @param {any} markdown - Model-formatted note body.
 * @returns {number} - Number of recognized question markers.
 */
export function countQuestionMarkers(markdown) {
  if (typeof markdown !== "string") return 0;
  const matches = markdown.match(/^\s*[-*+]\s*Q\d+\s*[:.)]/gim);
  return matches ? matches.length : 0;
}

/**
 * Appends the provenance footer to a rendered note body. The original
 * plugin's `Topic:` / `Number of Questions:` / `When:` lines come first; when
 * a dropdown topic was resolved, `Category:` and `Situation:` lines record
 * the full selection that was made; the with-hints flow adds
 * a final `Model:` line naming the model that actually answered.
 *
 * The user's request (`Number of Questions`) is always recorded. When the model
 * returned a different *known* number, a `Questions Returned:` line captures the
 * actual count so the mismatch is visible in the note rather than hidden. A
 * non-positive count means "unknown" (the plain flow passes 0 when no `- Qn:`
 * markers are recognizable) and omits the line instead of printing a false `0`.
 *
 * @param {string} body - The rendered (or model-formatted) markdown body.
 * @param {object} params - Footer metadata.
 * @param {string} [params.topic] - Topic requested by the user.
 * @param {string} [params.category] - Dropdown category, when a catalog topic was picked.
 * @param {string} [params.situation] - Dropdown situation phrase, when available.
 * @param {number} [params.numberOfQuestions] - Number of questions requested.
 * @param {number} [params.returnedQuestions] - Number of questions actually returned; omit or pass 0 when unknown.
 * @param {string} [params.stamp] - `Journaling_Questions_YYMMDD_HHMMSS` stamp.
 * @param {string} [params.model] - Model that answered: the selected model for AI Report, the actual (possibly fallback) model for AI Report with Hints.
 * @returns {string} - The full note markdown.
 */
export function appendJournalFooter(
  body,
  {
    topic,
    category,
    situation,
    numberOfQuestions,
    returnedQuestions,
    stamp,
    model,
  },
) {
  const subject = escapeMarkdownInline(trimText(topic) || DEFAULT_TOPIC);
  const requested =
    Number.isFinite(numberOfQuestions) && numberOfQuestions > 0
      ? Math.floor(numberOfQuestions)
      : DEFAULT_NUMBER_OF_QUESTIONS;
  const lines = ["", `> Topic: ${subject}.`];
  if (trimText(category))
    lines.push(`> Category: ${escapeMarkdownInline(trimText(category))}.`);
  if (trimText(situation))
    lines.push(`> Situation: ${escapeMarkdownInline(trimText(situation))}.`);
  lines.push(`> Number of Questions: ${requested}.`);
  if (
    Number.isFinite(returnedQuestions) &&
    returnedQuestions > 0 &&
    returnedQuestions !== requested
  ) {
    lines.push(`> Questions Returned: ${returnedQuestions}.`);
  }
  lines.push(
    // The stamp is internally generated (`Journaling_Questions_YYMMDD_HHMMSS`), so it
    // is emitted verbatim, exactly as the original plugin wrote it.
    `> When: ${trimText(stamp)}`,
  );
  if (trimText(model))
    lines.push(`> Model: ${escapeMarkdownInline(trimText(model))}.`);

  return `${trimText(body)}\n${lines.join("\n")}`;
}
