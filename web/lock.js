/*
 * Opens the locked news files. This reverses the steps in collector/lock.py,
 * so any change there must be made here too.
 *
 * The passcode itself is never stored. The phone keeps only the key made from
 * it, in a form that can open files but can't be read out or copied.
 */

import { useStore } from './storage.js';

/** Means the reader needs to enter the passcode, new or changed. */
export class LockedError extends Error {}

const nonceBytes = 12;
const fewestRounds = 600_000; // the same as KEY_ROUNDS in collector/lock.py

/** @type {CryptoKey | undefined} */
let key;

/** The copy the service worker kept, which opens without waiting for the network. @param {string} path */
async function savedCopy(path) {
  const copy = await caches.match(path);
  if (!copy) throw new Error(`${path} has no saved copy`);
  return copy;
}

/** @param {string} path */
async function download(path) {
  // "no-cache" asks whether the file has changed, instead of trusting an old copy.
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return response;
}

/** @param {string} name @param {CryptoKey} keyToUse @param {boolean} [fromCopy] */
async function openFile(name, keyToUse, fromCopy = false) {
  const response = await (fromCopy ? savedCopy : download)(`data/${name}`);
  return unlockFile(await response.arrayBuffer(), name, keyToUse);
}

/**
 * Unlocks and unzips one file. Its name is sealed in, so files can't be swapped.
 * @param {ArrayBuffer} locked
 * @param {string} name
 * @param {CryptoKey} keyToUse
 */
export async function unlockFile(locked, name, keyToUse) {
  const settings = {
    name: 'AES-GCM',
    iv: locked.slice(0, nonceBytes),
    additionalData: new TextEncoder().encode(name),
  };
  let contents;
  try {
    contents = await crypto.subtle.decrypt(settings, keyToUse, locked.slice(nonceBytes));
  } catch {
    throw new LockedError('The key does not fit');
  }
  const unzipped = new Blob([contents]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(unzipped).json();
}

/** @param {string} name such as "archive.locked" @param {boolean} [fromCopy] */
export async function loadLockedFile(name, fromCopy = false) {
  key ??= await useStore('keys', 'readonly', (store) => store.get('news')).catch(() => undefined);
  if (!key) throw new LockedError('No passcode has been entered');
  return openFile(name, key, fromCopy);
}

/**
 * Tries a passcode, and remembers its key if it fits.
 * @param {string} passcode
 * @returns {Promise<boolean>} false when the passcode is wrong
 */
export async function unlockWith(passcode) {
  /** @type {import('./types').LockSettings} */
  const settings = await (await download('data/lock.json')).json();
  const newKey = await makeKey(passcode, settings);
  try {
    await openFile('archive.locked', newKey);
  } catch (problem) {
    if (problem instanceof LockedError) return false;
    throw problem;
  }
  key = newKey;
  // If the phone won't store it, the news still opens until the app is closed.
  await useStore('keys', 'readwrite', (store) => store.put(newKey, 'news')).catch(console.error);
  navigator.storage?.persist?.().catch(() => {});
  return true;
}

/** @param {string} passcode @param {import('./types').LockSettings} settings */
export async function makeKey(passcode, { salt, rounds }) {
  if (!(rounds >= fewestRounds)) throw new Error('The lock settings are too weak to trust');
  // Forgives stray spaces, such as the one iPhone keyboards add after a word.
  const tidy = passcode
    .normalize('NFKC')
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/^ | $/g, '');
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(tidy),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: Uint8Array.from(atob(salt), (character) => character.charCodeAt(0)),
      iterations: rounds,
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false, // The key can't be read back out of the phone.
    ['decrypt'],
  );
}
