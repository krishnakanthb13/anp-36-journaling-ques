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
  GEMINI_FLASH_LITE_CHAIN,
  JOURNAL_QUESTIONS_FIELDS,
  JOURNAL_QUESTIONS_SCHEMA,
  buildCompletionMessage,
  buildStructuredJournalPrompt,
  journalOutputTokenBudget,
} from "../constants.js";
import { buildJournalStamp } from "../utils/datetime.js";
import {
  appendJournalFooter,
  renderAiJournalQuestions,
} from "../utils/markdown.js";
import { collectJournalOptions } from "./journalOptions.js";
import { saveReportNote } from "./reportNote.js";

/**
 * Generates journaling questions with Gemini structured output and writes them
 * into a new note under `-reports/-journal-ques`.
 *
 * @param {object} app - Amplenote API object.
 * @returns {Promise<void>}
 */
export async function runAiJournalQuestions(app) {
  // A top-level guard so no unexpected throw (e.g. a host whose `alert` rejects)
  // can escape as an unhandled action rejection. Everything below already
  // reports its own failures; this is the last-resort safety net.
  try {
    await performAiJournalQuestions(app);
  } catch (err) {
    try {
      await alertFailure(app, "AI Report with Hints could not complete.", err);
    } catch {
      // The host alert itself is unavailable; nothing further can be shown.
    }
  }
}

/**
 * Runs the "AI Report with Hints" flow. Split out so the exported entry can wrap
 * it in a last-resort guard.
 *
 * @param {object} app - Amplenote API object.
 * @returns {Promise<void>}
 */
async function performAiJournalQuestions(app) {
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
      maxOutputTokens: journalOutputTokenBudget(options.numberOfQuestions),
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
  // longer response cannot exceed what the user asked for. The rendered length
  // is captured so a short response is recorded and reported, not hidden.
  const questions = fields.questions.slice(0, options.numberOfQuestions);
  const returnedQuestions = questions.length;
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
      returnedQuestions,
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

  await alert(
    app,
    buildCompletionMessage(returnedQuestions, options.numberOfQuestions),
    { preface: PLUGIN_NAME },
  );
}
