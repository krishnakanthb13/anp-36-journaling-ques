/**
 * @file journaling-ques.js
 * @description Amplenote Plugin: Journaling Questions (anp-36-journaling-ques)
 * Generates journaling questions on a chosen topic/situation with Gemini and
 * writes them (with blank answer lines) into a new note tagged
 * `-reports/-journal-ques`.
 *
 * Both options are AI-generated; the names differ only in how the response is
 * obtained and rendered:
 * - "AI Report": the original plain-text flow — the model formats its own Markdown.
 * - "AI Structured Report": structured-output flow — Gemini returns JSON fields
 *   and the Markdown (intro + question/hint/answer groups) is assembled deterministically.
 *
 * @author Krishna Kanth B
 */

import { runAiJournalQuestions } from "./lib/features/aiJournalQuestions.js";
import { runJournalReport } from "./lib/features/journalReport.js";

const plugin = {
  appOption: {
    "AI Report": runJournalReport,
    "AI Structured Report": runAiJournalQuestions,
  },
};

export default plugin;
