/* Loads editions and the archive list. The service worker keeps copies for offline use. */

import { loadLockedFile } from './lock.js';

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
  const archive = await loadLockedFile('archive.locked', fromCopy);
  if (!archive[0]) throw new Error('No editions yet');
  const { date } = archive[0];
  // Always read again, since today's edition can gain stories.
  const edition = await loadLockedFile(`editions/${date}.locked`, fromCopy);
  loadedEditions.set(date, edition);
  return { archive, edition };
}

/** @param {string} date @returns {Promise<Edition>} */
export async function loadEdition(date) {
  const loaded = loadedEditions.get(date);
  if (loaded) return loaded;
  const edition = await loadLockedFile(`editions/${date}.locked`);
  loadedEditions.set(date, edition);
  return edition;
}
