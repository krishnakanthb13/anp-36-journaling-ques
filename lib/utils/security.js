/**
 * @file security.js
 * @description Defensive helpers for untrusted input: single-line text sanitizing for
 * third-party payloads, and transport verification for followed redirects. No app.* calls.
 * Mirrors anp-35-mood-ratings.
 */

// Invisible formatting characters stripped outright (soft hyphen, Arabic letter mark,
// Mongolian vowel separator, zero-width space, BOM). Spacing these would corrupt words.
const INVISIBLE_CHARS = /[\u00AD\u061C\u180E\u200B\uFEFF]/g;

// C0/C1 control characters plus bidi overrides (Trojan Source) and line separators.
// Matching control characters is the point here, hence the lint suppression.
// Zero-width joiner/non-joiner (U+200C/U+200D) are deliberately kept: they carry
// meaning in emoji sequences and several scripts.
/* eslint-disable no-control-regex */
const UNSAFE_CHARS =
  /[\u0000-\u001F\u007F-\u009F\u200E\u200F\u2028-\u202F\u2066-\u2069]/g;
/* eslint-enable no-control-regex */

/**
 * Collapses untrusted text onto a single line and caps its length.
 *
 * Provider payloads are interpolated into markdown, where a newline would start a new
 * block (a heading, list, or code fence) and break out of the layout we own. Removing
 * every line break keeps the text inline, so it can only ever be content.
 *
 * @param {any} value - Candidate text from an untrusted source.
 * @param {number} [maxLength=500] - Maximum characters kept before truncating.
 * @returns {string} - Single-line text, or an empty string for non-strings.
 */
export function sanitizeInline(value, maxLength = 500) {
  if (typeof value !== "string") return "";
  if (maxLength <= 0) return "";

  const cleaned = value
    .replace(INVISIBLE_CHARS, "")
    .replace(UNSAFE_CHARS, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLength) return cleaned;

  // Enforce the cap in the same unit it is measured in (UTF-16 code units) while
  // iterating by code point, so an astral character is never split in half.
  let truncated = "";
  for (const char of cleaned) {
    if (truncated.length + char.length > maxLength - 1) break;
    truncated += char;
  }

  return `${truncated.trimEnd()}…`;
}

/**
 * Safely trims a value that is expected to be a string.
 *
 * User-editable settings and prompt selections are not guaranteed to be strings, so
 * `(value || "").trim()` would throw a TypeError deep inside a formatting helper. This
 * returns an empty string instead, letting the caller's existing fallback take over.
 *
 * @param {any} value - Candidate string.
 * @returns {string} - The trimmed string, or an empty string for non-strings.
 */
export function trimText(value) {
  return typeof value === "string" ? value.trim() : "";
}

const MARKDOWN_SPECIAL_CHARS = /([\\`*_[\]()#!|~])/g;

/**
 * Neutralizes Markdown and HTML syntax in untrusted text before it is embedded in
 * note markdown. Collapses newlines first so a value can never start a new block.
 * The returned text is always a single line, so only its first character can open
 * a block (list, ordered list, or thematic break); that character is escaped too.
 *
 * @param {any} value - Untrusted text.
 * @returns {string} - Single-line text with Markdown/HTML constructs escaped.
 */
export function escapeMarkdownInline(value) {
  if (typeof value !== "string") return "";

  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) return "";

  const escaped = normalized
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(MARKDOWN_SPECIAL_CHARS, "\\$1");

  // `*`, `#`, backticks, and `>` are covered above; `-`, `+`, `=`, and `1.` are
  // block starters that would otherwise render as structure at the start of a line.
  return escaped.replace(/^([-+=])/, "\\$1").replace(/^(\d+)([.)])/, "$1\\$2");
}

// Paired dangerous elements (content included) and any remaining standalone
// dangerous tags. Deliberately a blocklist: ordinary inline HTML and prose
// angle brackets (e.g. `a < b`, `<name>` placeholders) pass through untouched.
const DANGEROUS_TAG_PAIR =
  /<(script|iframe|object|embed|form|svg|math|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DANGEROUS_TAG =
  /<\/?(script|iframe|object|embed|form|svg|math|style|link|meta|base|input|button|select|textarea|video|audio|source)\b[^>]*\/?>/gi;
// A handler can follow whitespace *or* a `/` (e.g. `<img/onerror=…>`), so both
// separators are allowed; otherwise the slash form slips past the blocklist.
const EVENT_HANDLER_ATTR =
  /(?:\s|\/)+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const DANGEROUS_URL_ATTR =
  /(\b(?:href|src)\s*=\s*)(?:"\s*(?:javascript|vbscript|data)\s*:[^"]*"|'\s*(?:javascript|vbscript|data)\s*:[^']*'|(?:javascript|vbscript|data)\s*:[^\s>]+)/gi;
const DANGEROUS_MARKDOWN_URL = /\]\(\s*(?:javascript|vbscript)\s*:[^\s]*\)/gi;
// Reference-style Markdown link definitions (`[ref]: javascript:…`) are a
// separate syntax from inline `](…)` links and need their own guard.
const DANGEROUS_MARKDOWN_DEF =
  /^(\s{0,3}\[[^\]]+\]:\s*)(?:javascript|vbscript|data)\s*:[^\n]*$/gim;

// Control characters, bidi overrides, and invisible characters stripped from
// model Markdown before it is inserted. Line feed (\n) is preserved so the
// note structure survives; CR and TAB are removed so obfuscated schemes like
// `java\tscript:` collapse to `javascript:` and are caught by the URL guards.
/* eslint-disable no-control-regex */
const UNSAFE_INLINE_CHARS =
  /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200E\u200F\u2028-\u202E\u2066-\u2069]/g;
/* eslint-enable no-control-regex */

/**
 * Removes dangerous inline HTML (and `javascript:`/`vbscript:` URLs) from
 * model-generated Markdown before it is written into a note. This is a
 * heuristic blocklist, not an HTML parser: paired dangerous elements are
 * removed with their contents, standalone dangerous tags are dropped,
 * event-handler (`on…`) attributes are stripped, and dangerous `href`/`src`
 * URLs are neutralized. Ordinary Markdown and benign inline HTML pass through.
 *
 * Control/invisible characters are removed first (preserving line feeds), which
 * also collapses tab-obfuscated schemes (`java\tscript:`) so the URL guards can
 * see them. Entity-encoded schemes (`&#106;avascript:`) are not decoded here —
 * this remains a heuristic blocklist, not an HTML parser.
 *
 * @param {any} value - Candidate Markdown text.
 * @returns {string} - The cleaned text, or an empty string for non-strings.
 */
export function stripDangerousHtml(value) {
  if (typeof value !== "string") return "";

  // Normalize first: strip invisible + control/bidi characters (keep `\n`) so
  // obfuscated URLs cannot hide behind control characters.
  let cleaned = value
    .replace(INVISIBLE_CHARS, "")
    .replace(UNSAFE_INLINE_CHARS, "");

  // Repeat for nested same-name elements (e.g. `<svg><svg>…</svg></svg>`),
  // which a single lazy pass only partially removes.
  for (let pass = 0; pass < 3; pass += 1) {
    const next = cleaned.replace(DANGEROUS_TAG_PAIR, "");
    if (next === cleaned) break;
    cleaned = next;
  }

  return cleaned
    .replace(DANGEROUS_TAG, "")
    .replace(EVENT_HANDLER_ATTR, "")
    .replace(DANGEROUS_URL_ATTR, '$1"#"')
    .replace(DANGEROUS_MARKDOWN_URL, "](#)")
    .replace(DANGEROUS_MARKDOWN_DEF, "$1#");
}

/**
 * Verifies that an outbound request URL is well-formed and uses `https:` before
 * the request is sent, so a misconfigured endpoint cannot downgrade transport.
 *
 * @param {string} url - The request URL about to be called.
 * @returns {void}
 * @throws {Error} - When the URL is malformed or not `https:`.
 */
export function assertHttpsUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Refusing to call the provider with a malformed URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error(
      "Refusing to call the provider over an insecure (non-HTTPS) URL.",
    );
  }
}

/**
 * Verifies that a followed redirect chain ended on `https:`.
 *
 * `fetch` follows cross-origin redirects by default, and a downgrade to `http:` would
 * expose the request. The final URL is authoritative, so it is checked after the request
 * rather than trusting the configured endpoint alone. Responses without a URL (test
 * doubles) are left alone; real responses always carry one.
 *
 * @param {object} response - A `fetch` response.
 * @param {string} [expectedHost] - When provided, the final URL must use this host.
 * @returns {void}
 * @throws {Error} - When the final URL is unparsable, not `https:`, or off-host.
 */
export function assertSecureResponseUrl(response, expectedHost) {
  const finalUrl = response?.url;
  if (typeof finalUrl !== "string" || !finalUrl) return;

  let parsed;
  try {
    parsed = new URL(finalUrl);
  } catch {
    throw new Error("The provider returned a response with a malformed URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error(
      "The provider redirected to an insecure (non-HTTPS) URL. Request blocked.",
    );
  }

  if (expectedHost && parsed.host !== expectedHost) {
    throw new Error(
      "The provider redirected to an unexpected host. Request blocked.",
    );
  }
}
