/* An app left open must notice a new day by itself. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { isTimeToCheck, noticeFor } from '../../web/updates.js';

Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });

const beforeMidnight = new Date(2026, 11, 24, 23, 59, 50);
const afterMidnight = new Date(2026, 11, 25, 0, 0, 10);

test('a new day is checked at once, and the same day every few minutes', () => {
  assert.equal(isTimeToCheck(beforeMidnight, afterMidnight), true);
  assert.equal(isTimeToCheck(afterMidnight, new Date(2026, 11, 25, 0, 3)), false);
  assert.equal(isTimeToCheck(afterMidnight, new Date(2026, 11, 25, 0, 6)), true);
});

test('an older edition always says so', () => {
  assert.equal(noticeFor('2026-12-24', beforeMidnight), '');
  assert.match(noticeFor('2026-12-24', afterMidnight), /isn’t ready yet. This is Thursday’s/);
  assert.match(noticeFor('2026-12-24', new Date(2026, 11, 25, 12)), /running late/);
  assert.equal(noticeFor('2026-12-25', afterMidnight), '');
});
