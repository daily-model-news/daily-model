/* Addresses, and showing text that may be hostile. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { movementBetween } from '../../web/movement.js';
import { labelFor, readRoute } from '../../web/routes.js';
import { pastEditionScreen } from '../../web/screens/edition.js';
import { followMessage } from '../../web/screens/following.js';
import { savedScreen } from '../../web/screens/lists.js';
import { passcodeScreen } from '../../web/screens/passcode.js';
import { storyScreen } from '../../web/screens/story.js';

test('reads each kind of address', () => {
  assert.deepEqual(readRoute('story-2026-01-05-ab12'), {
    kind: 'story',
    date: '2026-01-05',
    id: 'ab12',
  });
  assert.equal(readRoute('edition-2026-01-05').kind, 'edition');
  assert.equal(readRoute('section-research').id, 'research');
  assert.deepEqual(readRoute('models-cost'), { kind: 'models', date: '', id: 'cost' });
  assert.equal(readRoute('models').kind, 'models');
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
  const markup = storyScreen(
    story,
    attack,
    { story, date: attack },
    { route: attack, label: attack },
  );
  assert.ok(!markup.includes('<img'));
  assert.ok(!markup.includes('javascript:'));
});

test('each tap moves in the direction it leads', () => {
  const story = 'story-2026-01-05-ab12';
  assert.equal(movementBetween('', 'today'), 'appear');
  assert.equal(movementBetween('today', story), 'forward');
  assert.equal(movementBetween(story, 'story-2026-01-05-cd34'), 'forward');
  assert.equal(movementBetween(story, 'section-research'), 'back');
  assert.equal(movementBetween('section-research', 'following'), 'next');
  assert.equal(movementBetween('following', 'choose'), 'forward');
  assert.equal(movementBetween('today', 'section-launches'), 'next');
  assert.equal(movementBetween('section-research', 'section-launches'), 'previous');
  assert.equal(movementBetween('saved', 'today'), 'previous');
  assert.equal(movementBetween('models', 'models-cost'), 'next');
  assert.equal(movementBetween('models-new', 'models-cost'), 'previous');
  assert.equal(movementBetween('models-cost', 'saved'), 'next');
  assert.equal(movementBetween('edition-2026-01-05', 'archive'), 'back');
  assert.equal(movementBetween('today', 'edition-2026-01-05'), 'previous');
  assert.equal(movementBetween('edition-2026-01-04', 'edition-2026-01-05'), 'next');
  assert.equal(movementBetween('edition-2026-01-05', 'today'), 'next');
});

test('arrows lead to the days on either side, skipping days without an edition', () => {
  const archive = ['2026-01-07', '2026-01-05', '2026-01-02'].map((date) => ({
    date,
    story_count: 1,
    lead_headline: '',
  }));
  /** @param {string} date */
  const arrowsOn = (date) =>
    [
      ...pastEditionScreen({ date, stories: [], lead_id: '' }, archive).matchAll(
        /day-bar__arrow" href="#([^"]+)"/g,
      ),
    ].map((match) => match[1]);
  assert.deepEqual(arrowsOn('2026-01-05'), ['edition-2026-01-02', 'today']);
  assert.deepEqual(arrowsOn('2026-01-02'), ['edition-2026-01-05']);
});

test('the name stays on top of every screen, and no screen repeats it', () => {
  const page = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  assert.match(page, /<header class="masthead">The Daily Model<\/header>\s*<main id="screen">/);
  const edition = { date: '2026-01-05', stories: [], lead_id: '' };
  const screens = [pastEditionScreen(edition, []), savedScreen(), passcodeScreen()];
  for (const markup of screens) assert.ok(!markup.includes('The Daily Model'));
});

test('following and stopping each say what happens to the Following tab', () => {
  assert.match(
    followMessage('OpenAI', true),
    /^Following OpenAI\..*will now appear.*Following tab/,
  );
  assert.match(followMessage('OpenAI', false), /stopped following OpenAI\..*no longer/);
});
