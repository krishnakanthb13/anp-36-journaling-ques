/**
 * @file index.js
 * @description Barrel for the API layer: Amplenote app wrappers, the structured
 * Gemini REST client, and the plain-text Gemini transport.
 */

export {
  requireApiKey,
  alert,
  alertFailure,
  prompt,
  createNote,
  deleteNote,
  insertNoteContent,
  openNote,
  setStatus,
} from "./amplenote.js";

export { PLUGIN_NAME } from "../constants.js";

export { generateStructuredFields } from "./gemini.js";

export { generatePlainText } from "./geminiPlain.js";
