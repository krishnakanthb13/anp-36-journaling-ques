/**
 * @file geminiPlain.js
 * @description Plain-text Gemini transport for the "AI Report" flow. Preserves the
 * original flow's generation semantics — one plain-text prompt, a single attempt,
 * no fallback chain, and the model formats its own Markdown — but sends the
 * request through the first-party REST client in `./gemini.js` instead of
 * dynamically importing a third-party SDK at runtime (security remediation,
 * 2026-12-11). The REST defaults therefore apply: the shared four-category
 * safety settings, `GEMINI_TEMPERATURE`, the configured timeouts, and the
 * caller's output-token budget (the same scaled budget as the structured
 * flow, so large counts do not truncate).
 */

import { generateContent } from "./gemini.js";

/**
 * Generates plain-text (Markdown-formatted by the model) content with one attempt.
 *
 * @param {object} params - Request parameters.
 * @param {string} params.apiKey - Google Generative Language API key.
 * @param {string} params.model - Model id, e.g. `gemini-3.1-flash-lite`.
 * @param {string} params.prompt - The plain-text prompt (see `buildPlainJournalPrompt`).
 * @param {number} [params.maxOutputTokens] - Output token ceiling (the shared scaled budget).
 * @returns {Promise<string>} - The generated text, exactly as the model returned it.
 * @throws {Error} - When the request is rejected or the model returns an
 *   empty/whitespace-only response.
 */
export async function generatePlainText({
  apiKey,
  model,
  prompt,
  maxOutputTokens,
}) {
  const text = await generateContent({
    apiKey,
    model,
    prompt,
    maxOutputTokens,
  });

  // `generateContent` already rejects empty responses; this guard keeps the
  // plain-text contract explicit so a blank body can never become a
  // footer-only note. Non-empty text is returned verbatim.
  if (typeof text !== "string" || !text.trim()) {
    throw new Error(
      "Gemini returned an empty response. Try again or pick a different topic/model.",
    );
  }

  return text;
}
