/* This phone's database (IndexedDB). It holds saved and read stories, interests and the key
 * to the news. */

const databaseName = 'daily-model';
// Raise this number whenever a store is added, so phones create it.
const databaseVersion = 4;

/** @returns {Promise<IDBDatabase>} */
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, databaseVersion);
    request.onupgradeneeded = () => {
      const existing = request.result.objectStoreNames;
      // Phones that already have saved stories keep them.
      if (!existing.contains('saved-stories')) {
        request.result.createObjectStore('saved-stories', { keyPath: 'id' });
      }
      if (!existing.contains('keys')) request.result.createObjectStore('keys');
      if (!existing.contains('interests')) {
        request.result.createObjectStore('interests', { keyPath: 'id' });
      }
      if (!existing.contains('read-stories')) {
        request.result.createObjectStore('read-stories', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Runs one database action and waits until it is safely stored.
 * @template Result
 * @param {'saved-stories' | 'keys' | 'interests' | 'read-stories'} storeName
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest<Result>} action
 * @returns {Promise<Result>}
 */
export async function useStore(storeName, mode, action) {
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
