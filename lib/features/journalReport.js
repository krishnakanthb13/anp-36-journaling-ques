/**
 * @file journalReport.js
 * @description Plain-text "AI Report" flow, preserved from the original plugin: prompts
 * for a model, topic, and question count; sends one plain-text prompt through
 * the REST plain-text transport (the model formats its own Markdown, questions
 * and blank answer lines only); strips dangerous HTML from the result; then
 * writes it into a new note.
 *
 * Shared with the "AI Report with Hints" flow: the anp-30 model catalog, the
 * topic dropdown (with Random / Custom), the question-count parsing, title,
 * tag, footer, and alert wording. Failure handling is the one deliberate
 * upgrade over the original: generation/save failures now alert the user
 * (and roll back an empty note) instead of only logging to the console.
 */

import {
  PLUGIN_NAME,
  alert,
  alertFailure,
  generatePlainText,
  openNote,
  requireApiKey,
} from "../api/index.js";
import {
  buildPlainJournalPrompt,
  CANCELLED_MESSAGE,
  COMPLETED_MESSAGE,
  STARTED_MESSAGE,
  journalOutputTokenBudget,
} from "../constants.js";
import { buildJournalStamp } from "../utils/datetime.js";
import { appendJournalFooter } from "../utils/markdown.js";
import { stripDangerousHtml } from "../utils/security.js";
import { collectJournalOptions } from "./journalOptions.js";
import { saveReportNote } from "./reportNote.js";

/**
 * Generates journaling questions with the legacy plain-text flow and writes
 * them into a new note under `-reports/-journal-ques`.
 *
 * @param {object} app - Amplenote API object.
 * @returns {Promise<void>}
 */
export async function runJournalReport(app) {
  const apiKey = await requireApiKey(app);
  if (!apiKey) return;

  let options;
  try {
    options = await collectJournalOptions(app);
  } catch (err) {
    await alertFailure(app, "Could not read your journaling options.", err);
    return;
  }

  if (!options) {
    await alert(app, CANCELLED_MESSAGE, { preface: PLUGIN_NAME });
    return;
  }

  await alert(app, STARTED_MESSAGE, { preface: PLUGIN_NAME });

  let body;
  try {
    body = await generatePlainText({
      apiKey,
      model: options.model,
      maxOutputTokens: journalOutputTokenBudget(options.numberOfQuestions),
      prompt: buildPlainJournalPrompt({
        topic: options.topic.topic,
        situation: options.topic.situation,
        numberOfQuestions: options.numberOfQuestions,
      }),
    });
  } catch (err) {
    await alertFailure(app, "Journaling questions generation failed.", err);
    return;
  }

  // The model formats its own Markdown in this flow, so pass it through the
  // dangerous-HTML blocklist before inserting (ordinary Markdown is untouched).
  const markdown = appendJournalFooter(stripDangerousHtml(body), {
    topic: options.topic.topic,
    category: options.topic.category,
    situation: options.topic.situation,
    numberOfQuestions: options.numberOfQuestions,
    stamp: buildJournalStamp(),
    model: options.model,
  });

  const uuid = await saveReportNote(app, {
    title: options.topic.topic,
    markdown,
    noun: "AI report",
  });
  if (!uuid) return;

  try {
    await openNote(app, uuid);
  } catch (err) {
    await alertFailure(
      app,
      "AI Report saved, but the note could not be opened.",
      err,
    );
    return;
  }

  await alert(app, COMPLETED_MESSAGE, { preface: PLUGIN_NAME });
}
