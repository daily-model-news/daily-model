/* Addresses, and showing text that may be hostile. */

import assert from 'node:assert/strict';
import test from 'node:test';

import { movementBetween } from '../../web/movement.js';
import { labelFor, readRoute } from '../../web/routes.js';
import { storyScreen } from '../../web/screens/story.js';

test('reads each kind of address', () => {
  assert.deepEqual(readRoute('story-2026-01-05-ab12'), {
    kind: 'story',
    date: '2026-01-05',
    id: 'ab12',
  });
  assert.equal(readRoute('edition-2026-01-05').kind, 'edition');
  assert.equal(readRoute('section-research').id, 'research');
  assert.equal(readRoute('../../secrets').kind, 'today');
  assert.equal(labelFor('section-research'), 'Research');
});

test('hostile text and links in a story stay harmless', () => {
  const attack = '"><img src=x onerror=alert(1)>';
  const story = {
    id: attack,
    section: attack,
    headline: attack,
    summary: attack,
    teaser: attack,
    summary_source: attack,
    article: [attack, `## ${attack}`],
    article_source: attack,
    links: [{ name: attack, url: 'javascript:alert(1)', status: /** @type {const} */ ('working') }],
    picture: null,
  };
  const markup = storyScreen(story, attack, story, { route: attack, label: attack });
  assert.ok(!markup.includes('<img'));
  assert.ok(!markup.includes('javascript:'));
});

test('each tap moves in the direction it leads', () => {
  const story = 'story-2026-01-05-ab12';
  assert.equal(movementBetween('', 'today'), 'appear');
  assert.equal(movementBetween('today', story), 'forward');
  assert.equal(movementBetween(story, 'story-2026-01-05-cd34'), 'forward');
  assert.equal(movementBetween(story, 'section-research'), 'back');
  assert.equal(movementBetween('sections', 'section-research'), 'forward');
  assert.equal(movementBetween('section-research', 'sections'), 'back');
  assert.equal(movementBetween('today', 'section-launches'), 'next');
  assert.equal(movementBetween('section-research', 'section-launches'), 'previous');
  assert.equal(movementBetween('saved', 'today'), 'previous');
  assert.equal(movementBetween('edition-2026-01-05', 'archive'), 'back');
});
