/* Loads editions and the archive list. The service worker keeps copies for offline use. */

import { loadLockedFile } from './lock.js';

/** @typedef {import('./types').Edition} Edition */
/** @typedef {import('./types').ArchiveEntry} ArchiveEntry */

/** @type {Map<string, Edition>} */
const loadedEditions = new Map();

/** @returns {Promise<ArchiveEntry[]>} newest first */
export const loadArchive = () => loadLockedFile('archive.locked');

/**
 * @param {string} date
 * @param {boolean} [checkForChanges] fetch again, since today's edition can gain stories
 * @returns {Promise<Edition>}
 */
export async function loadEdition(date, checkForChanges = false) {
  const loaded = loadedEditions.get(date);
  if (loaded && !checkForChanges) return loaded;
  const edition = await loadLockedFile(`editions/${date}.locked`);
  loadedEditions.set(date, edition);
  return edition;
}
