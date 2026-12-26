/* A new day starts at midnight on the phone, and stories that were opened are remembered. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { untilToday } from '../../web/editions.js';
import { storyRow } from '../../web/parts.js';
import { markRead, tooManyToKeep } from '../../web/read-stories.js';

const archive = ['2026-12-25', '2026-12-24'].map((date) => ({
  date,
  story_count: 10,
  lead_headline: '',
}));

test('tomorrow’s edition waits for midnight on this phone', () => {
  const before = untilToday(archive, new Date(2026, 11, 24, 23, 59, 59));
  assert.deepEqual(
    before.map(({ date }) => date),
    ['2026-12-24'],
  );
  assert.equal(untilToday(archive, new Date(2026, 11, 25, 0, 0, 0)).length, 2);
});

test('a story that was opened is marked in lists', () => {
  Object.assign(globalThis, { indexedDB: { open: () => ({}) } });
  const story = {
    id: 'ab12',
    section: 'more',
    headline: 'News',
    summary: '',
    teaser: '',
    summary_source: '',
    article: [],
    article_source: '',
    links: [],
    picture: null,
  };
  assert.ok(!storyRow(story, '2026-12-24').includes('is-read'));
  markRead('ab12');
  const row = storyRow(story, '2026-12-24');
  assert.ok(row.includes('is-read'));
  assert.ok(row.includes('(read)'), 'VoiceOver says it too');
});

test('only the oldest read marks are forgotten', () => {
  const stored = Array.from({ length: 2003 }, (_, index) => ({ id: `${index}`, readAt: index }));
  assert.deepEqual(
    tooManyToKeep(stored).map(({ id }) => id),
    ['2', '1', '0'],
  );
});
