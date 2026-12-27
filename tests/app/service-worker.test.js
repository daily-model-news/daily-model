/* The copies kept for offline use, and when they are removed. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const code = readFileSync(new URL('../../web/service-worker.js', import.meta.url), 'utf8');
const site = 'https://news.test/data/';
const day = 24 * 60 * 60 * 1000;

/** A phone with the service worker, a clock that can be moved and a network that can go. */
function phone() {
  /** @type {Map<string, Response>} */
  const copies = new Map();
  const cache = {
    keys: async () => [...copies.keys()].map((url) => ({ url })),
    match: async (/** @type {{url: string}} */ { url }) => copies.get(url)?.clone(),
    put: async (/** @type {{url: string}} */ { url }, /** @type {Response} */ response) =>
      void copies.set(url, response),
    delete: async (/** @type {{url: string}} */ { url }) => copies.delete(url),
  };
  /** @type {Record<string, (event: any) => void>} */
  const listeners = {};
  const state = { now: 1_800_000_000_000, isOnline: true, copies };
  vm.runInNewContext(code, {
    self: {
      addEventListener: (/** @type {string} */ name, /** @type {any} */ action) =>
        (listeners[name] = action),
    },
    caches: { open: async () => cache },
    location: { origin: 'https://news.test' },
    Date: { now: () => state.now },
    fetch: async () => {
      if (!state.isOnline) throw new Error('offline');
      return new Response('news');
    },
    ...{ URL, Headers, Response, Number, String },
  });

  /** @param {string} name */
  async function open(name) {
    /** @type {Promise<unknown>[]} */
    const work = [];
    /** @type {Promise<Response> | undefined} */
    let answer;
    listeners.fetch?.({
      request: { url: site + name, method: 'GET' },
      respondWith: (/** @type {Promise<Response>} */ response) => (answer = response),
      waitUntil: (/** @type {Promise<unknown>} */ promise) => work.push(promise),
    });
    const text = await (await answer)?.text();
    await Promise.all(work);
    return text;
  }
  const kept = () => [...copies.keys()].map((url) => url.replace(site, ''));
  return { state, open, kept };
}

test('a day not opened for two weeks loses its copy, and opening it brings it back', async () => {
  const { state, open, kept } = phone();
  await open('editions/old.locked');
  await open('editions/reread.locked');
  state.now += 10 * day;
  state.isOnline = false;
  assert.equal(await open('editions/reread.locked'), 'news'); // Reading offline counts.
  state.isOnline = true;
  state.now += 5 * day;
  await open('archive.locked');
  assert.deepEqual(kept(), ['editions/reread.locked', 'archive.locked']);

  assert.equal(await open('editions/old.locked'), 'news');
  assert.ok(kept().includes('editions/old.locked'));
});

test('copies from before this rule get two weeks of their own', async () => {
  const { state, open, kept } = phone();
  state.copies.set(`${site}editions/before.locked`, new Response('news'));
  await open('archive.locked');
  assert.ok(kept().includes('editions/before.locked'));
  state.now += 15 * day;
  await open('archive.locked');
  assert.ok(!kept().includes('editions/before.locked'));
});
