/* Loads editions and the archive list. The service worker keeps copies for offline use. */

/** @typedef {import('./types').Edition} Edition */
/** @typedef {import('./types').ArchiveEntry} ArchiveEntry */

/** @type {Map<string, Edition>} */
const loadedEditions = new Map();

/** @param {string} path */
async function loadFile(path) {
  // "no-cache" asks whether the file has changed, instead of trusting an old copy.
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response.json();
}

/** @returns {Promise<ArchiveEntry[]>} newest first */
export const loadArchive = () => loadFile('data/archive.json');

/**
 * @param {string} date
 * @param {boolean} [checkForChanges] fetch again, since today's edition can gain stories
 * @returns {Promise<Edition>}
 */
export async function loadEdition(date, checkForChanges = false) {
  const loaded = loadedEditions.get(date);
  if (loaded && !checkForChanges) return loaded;
  const edition = await loadFile(`data/editions/${date}.json`);
  loadedEditions.set(date, edition);
  return edition;
}
