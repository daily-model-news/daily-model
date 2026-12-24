/*
 * Saved stories, kept in this phone's database (IndexedDB).
 *
 * A full copy of each story is stored, not just a link to it, so it stays
 * readable offline and after its edition is gone from the site.
 */

/** @typedef {import('./types').SavedStory} SavedStory */
/** @typedef {import('./types').Story} Story */

const databaseName = 'daily-model';
const storeName = 'saved-stories';

// A copy in memory lets screens draw without waiting for the database.
/** @type {Map<string, SavedStory>} */
const saved = new Map();

/** @returns {Promise<IDBDatabase>} */
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Runs one database action and waits until it is safely stored.
 * @template Result
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest<Result>} action
 * @returns {Promise<Result>}
 */
async function useStore(mode, action) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = action(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function loadSavedStories() {
  const stored = await useStore('readonly', (store) => store.getAll());
  for (const item of stored) saved.set(item.id, item);
}

export const isSaved = (/** @type {string} */ id) => saved.has(id);
export const findSaved = (/** @type {string} */ id) => saved.get(id);
export const listSaved = () => [...saved.values()].sort((a, b) => b.savedAt - a.savedAt);

/**
 * Saves a story, or removes it if already saved. Memory changes only after
 * the database has, so the bookmark never claims something that isn't stored.
 * @param {Story} story
 * @param {string} date
 */
export async function toggleSaved(story, date) {
  if (saved.has(story.id)) {
    await useStore('readwrite', (store) => store.delete(story.id));
    saved.delete(story.id);
    return;
  }
  const item = { id: story.id, date, savedAt: Date.now(), story };
  await useStore('readwrite', (store) => store.put(item));
  saved.set(story.id, item);
  // Asks the phone not to clear this storage when space runs low.
  navigator.storage?.persist?.().catch(() => {});
}
