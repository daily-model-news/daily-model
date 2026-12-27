/* Which stories count as being about a company or keyword. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { companies } from '../../web/interests.js';
import { isAbout } from '../../web/matching.js';

/** @param {string} headline @param {string} [source] */
const story = (headline, source = 'News') => ({
  id: 'a',
  section: 'more',
  headline,
  summary: '',
  teaser: '',
  summary_source: '',
  article: ['Claude is mentioned only deep inside the article.'],
  article_source: '',
  links: [{ name: source, url: 'https://a.com', status: /** @type {const} */ ('working') }],
  picture: null,
});

/** @param {string} id @param {string} headline @param {string} [source] */
function companyFinds(id, headline, source) {
  const company = companies.find((item) => item.id === id);
  assert.ok(company);
  return isAbout(story(headline, source), company);
}

/** @param {string} name @param {string} headline */
const keywordFinds = (name, headline) =>
  isAbout(story(headline), { id: name, name, alsoFinds: [] });

test('a company is found by its name, its products or as the source', () => {
  assert.ok(companyFinds('google', 'Gemini learns to draw'));
  assert.ok(companyFinds('openai', 'What GPT-9 can do'));
  assert.ok(companyFinds('anthropic', 'A new way to test models', 'Anthropic'));
  assert.ok(companyFinds('xai', 'SpaceXSI builds a data center')); // xAI’s newer name
});

test('a company is not found inside other words, or deep in an article', () => {
  assert.ok(!companyFinds('meta', 'A guide to meta-learning and metadata'));
  assert.ok(!companyFinds('apple', 'Pineapple farms try robots'));
  assert.ok(!companyFinds('anthropic', 'Something else entirely'));
});

test('keywords ignore capitals and find longer forms', () => {
  assert.ok(keywordFinds('chip', 'New Chips arrive'));
  assert.ok(keywordFinds('inteligência', 'A Inteligência que aprende'));
  assert.ok(!keywordFinds('chip', 'Microchip makers'));
});

test('short keywords match whole words only', () => {
  assert.ok(keywordFinds('ai', 'The AI boom'));
  assert.ok(!keywordFinds('ai', 'Taking aim at air travel'));
});

test('symbols in a keyword are taken as written', () => {
  assert.ok(keywordFinds('c++', 'Why C++ endures'));
  assert.ok(!keywordFinds('.*', 'Anything at all'));
});

test('each company has its own id', () => {
  assert.equal(new Set(companies.map(({ id }) => id)).size, companies.length);
});
