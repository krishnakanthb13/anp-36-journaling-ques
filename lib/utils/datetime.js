/**
 * @file datetime.js
 * @description Pure date/time formatting helpers for the journaling footer stamp.
 * No app.* calls.
 */

/**
 * Left-pads a value to two digits with a leading zero.
 *
 * @param {number} value - Number to pad (e.g. a month or a 2-digit year).
 * @returns {string} - Two-digit string, e.g. `"08"`.
 */
const pad = (value) => String(value).padStart(2, "0");

/**
 * Builds a compact `YYMMDD_HHMMSS` stamp used in generated note footers.
 *
 * @param {Date} [date=new Date()] - The moment to stamp.
 * @returns {string} - The stamp, e.g. `261208_143012`.
 */
export function formatStamp(date = new Date()) {
  const yymmdd = `${pad(date.getFullYear() % 100)}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const hhmmss = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `${yymmdd}_${hhmmss}`;
}

/**
 * Builds the footer stamp originally written as `Journaling_Questions_YYMMDD_HHMMSS`.
 *
 * @param {Date} [date=new Date()] - The moment to stamp.
 * @returns {string} - The composed stamp.
 */
export function buildJournalStamp(date = new Date()) {
  return `Journaling_Questions_${formatStamp(date)}`;
}
