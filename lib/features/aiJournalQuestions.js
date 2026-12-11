/**
 * @file aiJournalQuestions.js
 * @description "AI Report with Hints" flow: prompts for a model, topic/situation,
 * and question count; sends the request to Gemini as tagged JSON; receives
 * structured `{ intro, questions: [{ question, hint }] }` output; then renders
 * the Markdown deterministically and writes it into a new note.
 */

import {
  PLUGIN_NAME,
  alert,
  alertFailure,
  generateStructuredFields,
  openNote,
  requireApiKey,
  setStatus,
} from "../api/index.js";
import {
  CANCELLED_MESSAGE,
  COMPLETED_MESSAGE,
  GEMINI_BASE_OUTPUT_TOKEN_ESTIMATE,
  GEMINI_FLASH_LITE_CHAIN,
  GEMINI_MAX_OUTPUT_TOKENS,
  GEMINI_MAX_OUTPUT_TOKENS_CEILING,
  GEMINI_PER_QUESTION_TOKEN_ESTIMATE,
  JOURNAL_QUESTIONS_FIELDS,
  JOURNAL_QUESTIONS_SCHEMA,
  buildStructuredJournalPrompt,
} from "../constants.js";
import { buildJournalStamp } from "../utils/datetime.js";
import {
  appendJournalFooter,
  renderAiJournalQuestions,
} from "../utils/markdown.js";
import { collectJournalOptions } from "./journalOptions.js";
import { saveReportNote } from "./reportNote.js";

/**
 * Chooses the output-token budget. Longer question lists need more room so a
 * large requested count does not truncate mid-list.
 *
 * @param {number} numberOfQuestions - Requested question count.
 * @returns {number} - Output token budget.
 */
function outputTokenBudget(numberOfQuestions) {
  const estimate =
    GEMINI_BASE_OUTPUT_TOKEN_ESTIMATE +
    Math.max(0, numberOfQuestions) * GEMINI_PER_QUESTION_TOKEN_ESTIMATE;
  return Math.min(
    GEMINI_MAX_OUTPUT_TOKENS_CEILING,
    Math.max(GEMINI_MAX_OUTPUT_TOKENS, estimate),
  );
}

/**
 * Generates journaling questions with Gemini structured output and writes them
 * into a new note under `-reports/-journal-ques`.
 *
 * @param {object} app - Amplenote API object.
 * @returns {Promise<void>}
 */
export async function runAiJournalQuestions(app) {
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

  setStatus(app, "Generating your journaling questions…");

  let fields;
  let modelUsed = options.model;
  try {
    // The user's model choice goes first, then the Flash Lite backups.
    const models = [
      options.model,
      ...GEMINI_FLASH_LITE_CHAIN.filter((modelId) => modelId !== options.model),
    ];

    fields = await generateStructuredFields({
      apiKey,
      models,
      maxOutputTokens: outputTokenBudget(options.numberOfQuestions),
      fields: JOURNAL_QUESTIONS_FIELDS,
      responseSchema: JOURNAL_QUESTIONS_SCHEMA,
      requiredField: "questions",
      prompt: buildStructuredJournalPrompt({
        topic: options.topic.topic,
        situation: options.topic.situation,
        numberOfQuestions: options.numberOfQuestions,
      }),
      onModelUsed: (used) => {
        modelUsed = used;
      },
    });
  } catch (err) {
    setStatus(app, "");
    await alertFailure(app, "Journaling questions generation failed.", err);
    return;
  }

  const modelLabel =
    modelUsed !== options.model
      ? `${modelUsed} (fallback from ${options.model})`
      : modelUsed;
  // The model is asked for exactly the requested count; slice defensively so a
  // longer response cannot exceed what the user asked for.
  const questions = fields.questions.slice(0, options.numberOfQuestions);
  const markdown = appendJournalFooter(
    renderAiJournalQuestions({
      intro: fields.intro,
      questions,
      topic: options.topic.topic,
    }),
    {
      topic: options.topic.topic,
      category: options.topic.category,
      situation: options.topic.situation,
      numberOfQuestions: options.numberOfQuestions,
      stamp: buildJournalStamp(),
      model: modelLabel,
    },
  );

  setStatus(app, "Saving your journaling questions…");

  const uuid = await saveReportNote(app, {
    title: options.topic.topic,
    markdown,
    noun: "AI report with hints",
  });
  setStatus(app, "");
  if (!uuid) return;

  try {
    await openNote(app, uuid);
  } catch (err) {
    await alertFailure(
      app,
      "AI Report with Hints saved, but the note could not be opened.",
      err,
    );
    return;
  }

  await alert(app, COMPLETED_MESSAGE, { preface: PLUGIN_NAME });
}
