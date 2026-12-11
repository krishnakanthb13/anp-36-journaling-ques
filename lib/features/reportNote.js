/**
 * @file reportNote.js
 * @description Shared transactional note write for both journaling flows: create
 * the note, insert the markdown, and roll back the newly created note if the
 * insert fails. Single-sourced so both features report failures identically.
 */

import {
  alertFailure,
  createNote,
  deleteNote,
  insertNoteContent,
  setStatus,
} from "../api/index.js";
import { TAG_JOURNAL_REPORTS } from "../constants.js";

/**
 * Creates a journaling note titled with the resolved topic and writes the
 * rendered markdown into it under `-reports/-journal-ques`.
 *
 * On an insert failure the just-created (empty) note is deleted, and the alert
 * reports whether the rollback succeeded. Existing notes are never touched.
 *
 * @param {object} app - Amplenote API object.
 * @param {object} params - Save parameters.
 * @param {string} params.title - Note title (the resolved topic, as in the original plugin).
 * @param {string} params.markdown - Rendered note body.
 * @param {string} params.noun - "AI report" or "AI report with hints", used in messages.
 * @returns {Promise<string|null>} - The new note UUID, or null after alerting.
 */
export async function saveReportNote(app, { title, markdown, noun }) {
  let uuid;
  try {
    uuid = await createNote(app, title, [TAG_JOURNAL_REPORTS]);
    await insertNoteContent(app, uuid, markdown);
    return uuid;
  } catch (err) {
    let summary = `Could not create the journaling questions ${noun} note.`;
    if (uuid) {
      summary = `Could not write the ${noun} into the new note (${uuid}).`;
      try {
        const deleted = await deleteNote(app, uuid);
        summary +=
          deleted === false
            ? " An empty note may have been left behind."
            : " The empty note was removed.";
      } catch {
        summary += " An empty note may have been left behind.";
      }
    }
    // Clear any "…ing" status before alerting so it is not left showing behind the dialog.
    setStatus(app, "");
    await alertFailure(app, summary, err);
    return null;
  }
}
