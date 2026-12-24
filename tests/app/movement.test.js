/* The page must not change in the middle of a movement, or the movement stutters. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { moveTo, whenStill } from '../../web/movement.js';

test('other work can wait until a movement has finished', async () => {
  /** @type {string[]} */
  const happened = [];
  let finishMovement = () => {};
  Object.assign(globalThis, {
    matchMedia: () => ({ matches: false }),
    document: {
      documentElement: { dataset: {} },
      getElementById: () => null,
      startViewTransition: (/** @type {() => void} */ swap) => {
        swap();
        const finished = new Promise((resolve) => (finishMovement = () => resolve(undefined)));
        return { ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), finished };
      },
    },
  });

  await moveTo('forward', () => happened.push('screen swapped'));
  const waiting = whenStill().then(() => happened.push('news shown'));
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.deepEqual(happened, ['screen swapped']);
  finishMovement();
  await waiting;
  assert.deepEqual(happened, ['screen swapped', 'news shown']);
});
