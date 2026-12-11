/**
 * @file markdown.js
 * @description Pure markdown builders for generated journaling notes. The layout is
 * owned here, not by the model, so it stays consistent across models and runs.
 * No app.* calls.
 */

import { DEFAULT_TOPIC } from "../constants.js";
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
 * Appends the provenance footer to a rendered note body. The original
 * plugin's `Topic:` / `Number of Questions:` / `When:` lines come first; when
 * a dropdown topic was resolved, `Category:` and `Situation:` lines record
 * the full selection that was made; the with-hints flow adds
 * a final `Model:` line naming the model that actually answered.
 *
 * @param {string} body - The rendered (or model-formatted) markdown body.
 * @param {object} params - Footer metadata.
 * @param {string} [params.topic] - Topic requested by the user.
 * @param {string} [params.category] - Dropdown category, when a catalog topic was picked.
 * @param {string} [params.situation] - Dropdown situation phrase, when available.
 * @param {number} [params.numberOfQuestions] - Number of questions requested.
 * @param {string} [params.stamp] - `Journaling_Questions_YYMMDD_HHMMSS` stamp.
 * @param {string} [params.model] - Model that answered: the selected model for AI Report, the actual (possibly fallback) model for AI Report with Hints.
 * @returns {string} - The full note markdown.
 */
export function appendJournalFooter(
  body,
  { topic, category, situation, numberOfQuestions, stamp, model },
) {
  const subject = escapeMarkdownInline(trimText(topic) || DEFAULT_TOPIC);
  const lines = ["", `> Topic: ${subject}.`];
  if (trimText(category))
    lines.push(`> Category: ${escapeMarkdownInline(trimText(category))}.`);
  if (trimText(situation))
    lines.push(`> Situation: ${escapeMarkdownInline(trimText(situation))}.`);
  lines.push(
    `> Number of Questions: ${numberOfQuestions}.`,
    // The stamp is internally generated (`Journaling_Questions_YYMMDD_HHMMSS`), so it
    // is emitted verbatim, exactly as the original plugin wrote it.
    `> When: ${trimText(stamp)}`,
  );
  if (trimText(model))
    lines.push(`> Model: ${escapeMarkdownInline(trimText(model))}.`);

  return `${trimText(body)}\n${lines.join("\n")}`;
}
