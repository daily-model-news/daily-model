/* Loads editions and the archive list. The service worker keeps copies for offline use. */

import { loadLockedFile } from './lock.js';
import { today } from './text.js';

/** @typedef {import('./types').Edition} Edition */
/** @typedef {import('./types').ArchiveEntry} ArchiveEntry */

/** @type {Map<string, Edition>} */
const loadedEditions = new Map();

/**
 * The newest edition and the list of all of them.
 * @param {boolean} [fromCopy] use only what this phone already has, which is almost instant
 * @returns {Promise<{archive: ArchiveEntry[], edition: Edition}>}
 */
export async function loadNewest(fromCopy = false) {
  /** @type {ArchiveEntry[]} newest first */
  const everything = await loadLockedFile('archive.locked', fromCopy);
  const archive = untilToday(everything);
  if (!archive[0]) throw new Error('No editions yet');
  // Keeping tomorrow's edition now lets it open at midnight, even without a connection.
  const next = everything[0]?.date;
  if (next && next !== archive[0].date && !fromCopy) {
    loadLockedFile(`editions/${next}.locked`).catch(() => {}); // The next check tries again.
  }
  const { date } = archive[0];
  // Always read again, since today's edition can gain stories.
  const edition = await loadLockedFile(`editions/${date}.locked`, fromCopy);
  loadedEditions.set(date, edition);
  return { archive, edition };
}

/**
 * Tomorrow's edition is ready the evening before, and waits for this phone's midnight.
 * @param {ArchiveEntry[]} archive
 */
export const untilToday = (archive, now = new Date()) =>
  archive.filter(({ date }) => date <= today(now));

/** @param {string} date @returns {Promise<Edition>} */
export async function loadEdition(date) {
  const loaded = loadedEditions.get(date);
  if (loaded) return loaded;
  const edition = await loadLockedFile(`editions/${date}.locked`);
  loadedEditions.set(date, edition);
  return edition;
}
