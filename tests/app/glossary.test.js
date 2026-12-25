/* Finding words from the glossary in a story, and explaining them. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { chooseBackground, createMarker } from '../../web/glossary.js';

/** @param {string} name @param {string[]} finds @param {boolean} [isFamiliar] @returns {import('../../web/types').Definition} */
const define = (name, finds, isFamiliar = false) => ({
  name,
  kind: 'term',
  finds,
  isFamiliar,
  explains: `About ${name}.`,
  checked: '2026-12-24',
});
const glossary = [
  define('Claude', ['Claude'], true),
  define('Claude Code', ['Claude Code']),
  define('Open weights', ['open weights', 'open-weight']),
  define('RAG', ['RAG']),
  define('Muse', ["Meta's Muse"]),
];
/** @param {string} text */
const termsIn = (text) =>
  [...createMarker(glossary)(text).matchAll(/data-term="([^"]+)"/g)].map((match) => match[1]);

test('finds whole words, longest first', () => {
  assert.deepEqual(termsIn('Claude Code beats Claude'), ['Claude Code', 'Claude']);
  assert.deepEqual(termsIn('An OPEN-WEIGHT model with Open weights'), ['Open weights']);
  assert.deepEqual(termsIn('a rag and some Claudette'), []);
});

test('finds the special hyphens and quotes that news sites use', () => {
  assert.deepEqual(termsIn('Meta’s Muse is open‑weight'), ['Muse', 'Open weights']);
});

test('marks a word once and keeps the text harmless', () => {
  const mark = createMarker(glossary);
  const markup = mark('<img src=x onerror=alert(1)> RAG & RAG');
  assert.ok(markup.startsWith('&lt;img src=x onerror=alert(1)&gt; <button'));
  assert.ok(markup.endsWith('</button> &amp; RAG'));
  assert.equal(mark('RAG again'), 'RAG again');
});

/** @param {string} headline @param {string} summary @param {string[]} article */
const backgroundOf = (headline, summary, article) => {
  const story = /** @type {unknown} */ ({ headline, summary, article });
  return chooseBackground(/** @type {import('../../web/types').Story} */ (story), glossary).map(
    ({ name }) => name,
  );
};

test('the background leaves out widely known names and stops at three', () => {
  assert.deepEqual(
    backgroundOf('Claude and RAG', 'Claude Code, Meta’s Muse and open weights', []),
    ['RAG', 'Claude Code', 'Muse'],
  );
});

test('the background adds what an article keeps mentioning, not what it mentions once', () => {
  assert.deepEqual(backgroundOf('RAG', '', ['Claude Code', 'open weights '.repeat(3)]), [
    'RAG',
    'Open weights',
  ]);
});

test('every wording in the real glossary can be found', () => {
  /** @type {import('../../web/types').Definition[]} */
  const real = JSON.parse(
    readFileSync(new URL('../../web/glossary.json', import.meta.url), 'utf8'),
  );
  for (const { name, finds } of real) {
    for (const wording of finds) {
      const markup = createMarker(real)(`the ${wording} here`);
      assert.ok(markup.includes(`data-term="${name}"`), `${wording} should find ${name}`);
    }
  }
});
