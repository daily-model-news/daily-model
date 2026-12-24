/* The phone must open what collector/lock.py locks. tests/test_lock.py opens the same sample. */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { LockedError, makeKey, unlockFile } from '../../web/lock.js';

const sample = JSON.parse(
  await readFile(new URL('../samples/locked-file.json', import.meta.url), 'utf8'),
);
const locked = Uint8Array.from(Buffer.from(sample.locked, 'base64')).buffer;

test('opens a file locked by the collector', async () => {
  const key = await makeKey(sample.passcode, sample);
  assert.deepEqual(await unlockFile(locked, sample.name, key), sample.contents);
});

test('refuses a wrong passcode, and a file under another name', async () => {
  const wrongKey = await makeKey('some other words entirely', sample);
  await assert.rejects(unlockFile(locked, sample.name, wrongKey), LockedError);
  const key = await makeKey(sample.passcode, sample);
  await assert.rejects(unlockFile(locked, 'archive.locked', key), LockedError);
});

test('refuses weakened lock settings', async () => {
  await assert.rejects(makeKey(sample.passcode, { ...sample, rounds: 1 }), /too weak/);
});

test('makes a key that cannot be copied off the phone', async () => {
  const key = await makeKey(sample.passcode, sample);
  assert.equal(key.extractable, false);
  assert.deepEqual(key.usages, ['decrypt']);
});
