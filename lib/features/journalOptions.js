/**
 * @file journalOptions.js
 * @description Shared prompt collection for both journaling flows: the user picks
 * a Gemini model, a topic/situation from the dropdown (or Random / Custom), and
 * the number of questions. Only the generation step differs between flows.
 */

import { prompt } from "../api/index.js";
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_NUMBER_OF_QUESTIONS,
  JOURNAL_PROMPT,
  buildModelOptions,
  buildTopicInputs,
  normalizeModel,
  resolveJournalTopic,
} from "../constants.js";
import {
  normalizePromptResult,
  parseNumberOfQuestions,
} from "../utils/coerce.js";

/**
 * Collects the model, topic, and question-count choices from the user.
 *
 * @param {object} app - Amplenote API object.
 * @returns {Promise<{ model: string, topic: { id: string, topic: string, situation: string }, numberOfQuestions: number } | null>} - The choices, or null when cancelled.
 */
export async function collectJournalOptions(app) {
  const inputs = [
    {
      label: "Gemini Model variants",
      type: "select",
      options: buildModelOptions(),
      value: DEFAULT_GEMINI_MODEL,
    },
    ...buildTopicInputs(),
    {
      label: "Number of Question?",
      type: "string",
      value: DEFAULT_NUMBER_OF_QUESTIONS,
    },
  ];
  const result = await prompt(app, JOURNAL_PROMPT, { inputs });
  const values = normalizePromptResult(result, inputs);
  if (!values) return null;

  // Values are positional; `normalizePromptResult` also supports label-keyed object results.
  const [model, topicSelection, customTopic, numberOfQuestions] = values;

  // A short/malformed answer set must not silently degrade to "recommended model
  // + random topic" — the user would journal about a topic they did not choose.
  // Surface it instead; the caller reports "Could not read your journaling options."
  if (model == null || (topicSelection == null && customTopic == null)) {
    throw new Error(
      "The journaling prompt did not return a complete set of options.",
    );
  }

  return {
    model: normalizeModel(model),
    topic: resolveJournalTopic(topicSelection, customTopic),
    numberOfQuestions: parseNumberOfQuestions(
      numberOfQuestions,
      DEFAULT_NUMBER_OF_QUESTIONS,
    ),
  };
}
