/* Which stories have been opened, so lists can mark them. It is kept on this phone only. */

import { useStore } from './storage.js';

const storeName = 'read-stories';
const mostRemembered = 2000; // several months of reading

// A copy in memory lets screens draw without waiting for the database.
/** @type {Set<string>} */
const read = new Set();

export async function loadReadStories() {
  const stored = await useStore(storeName, 'readonly', (store) => store.getAll());
  for (const item of stored) read.add(item.id);
  for (const { id } of tooManyToKeep(stored)) {
    await useStore(storeName, 'readwrite', (store) => store.delete(id));
  }
}

/** The oldest ones past the limit. @param {{id: string, readAt: number}[]} stored */
export const tooManyToKeep = (stored) =>
  [...stored].sort((a, b) => b.readAt - a.readAt).slice(mostRemembered);

export const isRead = (/** @type {string} */ id) => read.has(id);

/** The mark shows at once, even on a phone that can't store it. @param {string} id */
export function markRead(id) {
  read.add(id);
  useStore(storeName, 'readwrite', (store) => store.put({ id, readAt: Date.now() })).catch(
    console.error,
  );
}
