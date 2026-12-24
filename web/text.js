/* Small helpers: makes news text safe to show, formats dates, and waits. */

/** @param {number} milliseconds @returns {Promise<void>} */
export const pause = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, Math.max(0, milliseconds)));

/** Turns text into harmless characters, so nothing in a story can act as code. */
export const escapeText = (/** @type {string} */ text) =>
  text.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? '',
  );

/** Allows only secure web links. Anything else leads nowhere. */
export const safeUrl = (/** @type {string} */ url) =>
  /^https:\/\//i.test(url) ? escapeText(url) : '#today';

/** Reads "2026-12-24" as that day on this phone, whatever its time zone. */
const toDate = (/** @type {string} */ day) => new Date(`${day}T12:00:00`);

export const longDate = (/** @type {string} */ day) =>
  toDate(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

export const weekday = (/** @type {string} */ day) =>
  toDate(day).toLocaleDateString('en-US', { weekday: 'long' });

export const shortDate = (/** @type {string} */ day) =>
  toDate(day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** Today as "2026-12-24", in this phone's time zone. */
export function today() {
  const now = new Date();
  const twoDigits = (/** @type {number} */ number) => String(number).padStart(2, '0');
  return `${now.getFullYear()}-${twoDigits(now.getMonth() + 1)}-${twoDigits(now.getDate())}`;
}
