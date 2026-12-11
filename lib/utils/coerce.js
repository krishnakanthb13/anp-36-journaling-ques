/**
 * @file coerce.js
 * @description Defensive coercion for `app.prompt` responses: the array/object shape
 * of the returned answers, and the free-text number-of-questions answer. Pure, no app.* calls.
 */

import {
  DEFAULT_NUMBER_OF_QUESTIONS,
  MAX_NUMBER_OF_QUESTIONS,
} from "../constants.js";

/**
 * Normalizes an `app.prompt` result into a positional value array. Supports arrays,
 * label-keyed objects, and single primitive answers so a valid response is never
 * mistaken for a cancellation.
 *
 * @param {any} result - Raw `app.prompt` return value.
 * @param {Array<{ label?: string }>} [inputs=[]] - Inputs passed to `app.prompt`, in order.
 * @returns {any[]|null} - Positional values, or null when the prompt was cancelled.
 */
export function normalizePromptResult(result, inputs = []) {
  if (result === null || result === undefined) return null;
  if (Array.isArray(result)) {
    // An empty answers array means the host cancelled rather than collecting input.
    if (result.length === 0 && inputs.length > 0) return null;
    return result;
  }

  if (typeof result === "object") {
    // An empty object is a cancelled/empty prompt, not a set of blank answers.
    if (inputs.length > 0 && Object.keys(result).length === 0) return null;
    return inputs.map((input, index) => {
      const label = input?.label;
      if (label && Object.prototype.hasOwnProperty.call(result, label)) {
        return result[label];
      }
      return result[index];
    });
  }

  // A lone primitive answer (for example, a single-value prompt).
  return [result];
}

/**
 * Parses the "Number of Question?" answer into a positive integer count. The
 * prompt field is a free-text string, so blank or non-numeric input falls back
 * to the default instead of propagating NaN into the prompt/rendering.
 *
 * @param {any} value - Raw count value from the prompt.
 * @param {number} [fallback=5] - Count used when the value is not a positive number.
 * @returns {number} - Whole count between 1 and `MAX_NUMBER_OF_QUESTIONS`.
 */
export function parseNumberOfQuestions(
  value,
  fallback = DEFAULT_NUMBER_OF_QUESTIONS,
) {
  // Clamp the fallback too, so a caller-supplied fallback cannot smuggle an
  // out-of-range count past the UI clamp.
  const safeFallback =
    Number.isFinite(fallback) && fallback > 0
      ? Math.min(MAX_NUMBER_OF_QUESTIONS, Math.max(1, Math.floor(fallback)))
      : DEFAULT_NUMBER_OF_QUESTIONS;

  const parsed = Number(typeof value === "string" ? value.trim() : value);
  if (!Number.isFinite(parsed) || parsed <= 0) return safeFallback;
  return Math.min(MAX_NUMBER_OF_QUESTIONS, Math.max(1, Math.floor(parsed)));
}
