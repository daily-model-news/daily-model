/* A section's screen has enough stories, even on a quiet day. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { LockedError } from '../../web/lock.js';
import { sectionScreen } from '../../web/screens/lists.js';
import { listSectionStories, openSection, whenSectionIsFull } from '../../web/section-stories.js';

/** @param {string} id @param {string} [section] */
const story = (id, section = 'engineering') => ({
  id,
  section,
  headline: `Headline ${id}`,
  summary: '',
  teaser: '',
  summary_source: '',
  article: [],
  article_source: '',
  links: [],
  picture: null,
});

/** @param {string} date @param {import('../../web/types').Story[]} stories */
const edition = (date, stories) => ({ date, stories, lead_id: '' });

const dates = ['2026-01-09', '2026-01-08', '2026-01-07', '2026-01-06'];
const archive = dates.map((date) => ({ date, story_count: 1, lead_headline: '' }));

/** @param {import('../../web/types').Story[]} today @param {Record<string, import('../../web/types').Story[]>} past */
function open(today, past) {
  /** @type {string[]} */
  const loaded = [];
  const context = { edition: edition('2026-01-09', today), archive, notice: '' };
  const load = async (/** @type {string} */ date) => {
    loaded.push(date);
    const stories = past[date];
    if (!stories) throw new Error('offline');
    return edition(date, stories);
  };
  return { context, loaded, result: openSection(context, 'engineering', load) };
}

/** @param {import('../../web/types').DatedStory[]} stories */
const ids = (stories) => stories.map((item) => item.story.id);

test('older stories fill a quiet section, newest first, up to five', async () => {
  const { context, result } = open([story('new'), story('other', 'policy')], {
    '2026-01-08': [story('a'), story('new'), story('b')],
    '2026-01-07': [story('c'), story('d'), story('e')],
  });
  const stories = await result;
  assert.deepEqual(ids(stories), ['new', 'a', 'b', 'c', 'd']);
  assert.deepEqual(listSectionStories('engineering'), stories); // "Next story" follows the same list.

  const markup = sectionScreen(context, 'engineering', stories);
  assert.ok(markup.indexOf('Headline new') < markup.indexOf('Earlier'));
  assert.ok(markup.indexOf('Earlier') < markup.indexOf('Headline a'));
  assert.match(markup, /#story-2026-01-08-a"/); // Its own day, so it opens and stays read.
  assert.match(markup, /Jan 8/);
});

test('a full section keeps all of its stories and loads nothing more', async () => {
  const today = ['1', '2', '3', '4', '5', '6'].map((id) => story(id));
  const { context, loaded, result } = open(today, {});
  const stories = await result;
  assert.equal(stories.length, 6);
  assert.deepEqual(loaded, []);
  assert.ok(!sectionScreen(context, 'engineering', stories).includes('Earlier'));
});

test('a day that will not load or open is skipped', async () => {
  const { result } = open([], { '2026-01-07': [story('c')] });
  assert.deepEqual(ids(await result), ['c']);

  const context = { edition: edition('2026-01-09', []), archive, notice: '' };
  const damaged = async () => {
    throw new LockedError('The key does not fit');
  };
  assert.deepEqual(await openSection(context, 'engineering', damaged), []);
});

test('today’s stories never wait for older ones, which arrive later', async () => {
  /** @type {(value: import('../../web/types').Edition) => void} */
  let answer = () => {};
  const slow = () => new Promise((resolve) => (answer = resolve));
  const oneDay = archive.slice(0, 2);
  const context = { edition: edition('2026-01-09', [story('new')]), archive: oneDay, notice: '' };
  assert.deepEqual(ids(await openSection(context, 'engineering', slow)), ['new']);

  // Another section opened meanwhile keeps its own list.
  const policy = {
    ...context,
    edition: edition('2026-01-09', [story('p', 'policy')]),
    archive: [],
  };
  await openSection(policy, 'policy');
  answer(edition('2026-01-08', [story('a')]));
  assert.deepEqual(ids(await whenSectionIsFull('engineering')), ['new', 'a']);
  assert.deepEqual(ids(listSectionStories('policy')), ['p']);
});

test('every section can be reached, even with nothing in it today', () => {
  const context = { edition: edition('2026-01-09', [story('new')]), archive, notice: '' };
  assert.match(sectionScreen(context, 'engineering', []), /href="#section-policy"/);
});

test('a day that never answers does not hide the days before it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const load = (/** @type {string} */ date) =>
    date === '2026-01-08'
      ? new Promise(() => {})
      : Promise.resolve(edition(date, [story(`on-${date}`)]));
  const context = { edition: edition('2026-01-09', [story('new')]), archive, notice: '' };
  const opened = openSection(context, 'engineering', load);
  t.mock.timers.tick(6_000);
  await opened;
  const stories = await whenSectionIsFull('engineering');
  assert.deepEqual(ids(stories), ['new', 'on-2026-01-07', 'on-2026-01-06']);
});
