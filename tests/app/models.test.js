/* What the Models tab says about its numbers. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { timeChart } from '../../web/charts.js';
import { companyName, mixNews } from '../../web/models.js';
import { costSummary, gapSummary, leaderTitle, modelsScreen } from '../../web/screens/models.js';

/** @typedef {import('../../web/types').ModelReport} ModelReport */

/** @type {ModelReport} */
const report = JSON.parse(readFileSync(new URL('../samples/models.json', import.meta.url), 'utf8'));
const phone = { clientWidth: 375 };
Object.assign(globalThis, {
  document: { documentElement: phone },
  getComputedStyle: () => ({ fontSize: '17px' }),
});

/** @param {string} headline @param {string} [id] */
const launch = (headline, id = 'a1') => ({
  date: '2026-01-06',
  story: {
    id,
    section: 'launches',
    headline,
    summary: '',
    teaser: '',
    summary_source: '',
    article: [],
    article_source: '',
    links: [],
    picture: null,
  },
});

/** @param {string} name @param {number} score */
const ranked = (name, score) => ({ name, company: 'openai', is_open: false, score, tests: 2 });
/** @param {string} name @param {number} overall @param {number} written */
const priced = (name, overall, written) => ({
  name,
  company: 'openai',
  is_open: false,
  overall,
  read_price: 1,
  written_price: written,
  is_makers_price: true,
});

test('every view draws, and every company has a name', () => {
  for (const id of ['', 'reasoning', 'cost', 'time', 'new', 'releases', 'features', 'odd']) {
    assert.ok(modelsScreen(id, report, []).includes('section-strip'), id);
  }
  for (const { company } of [...report.priced, ...report.newest]) assert.ok(companyName(company));
});

test('hostile text in a model’s name stays harmless', () => {
  const attack = '"><img src=x onerror=alert(1)>';
  /** @type {ModelReport} */
  const hostile = JSON.parse(JSON.stringify(report));
  for (const list of [
    hostile.priced,
    hostile.newest,
    hostile.best_records,
    hostile.open_records,
    ...hostile.groups.map((group) => group.ranked),
  ]) {
    for (const item of list) Object.assign(item, { name: attack, company: attack });
  }
  for (const group of hostile.groups) Object.assign(group, { too_new: [attack], covers: attack });
  for (const id of ['', 'cost', 'time', 'new']) {
    assert.ok(!modelsScreen(id, hostile, [launch(attack)]).includes('<img'), id);
  }
});

test('titles follow the numbers', () => {
  const group = { id: 'a', name: 'Coding', covers: '', test_count: 3, too_new: [] };
  const [a, b] = [ranked('Ada', 80), ranked('Bea Preview', 80)];
  assert.equal(leaderTitle({ ...group, ranked: [a, ranked('Cy', 70)] }), 'Ada leads in coding');
  assert.equal(leaderTitle({ ...group, ranked: [a, b] }), 'Ada and Bea tie in coding');

  const cheap = costSummary([
    priced('Ada', 170, 20),
    priced('Bea', 160, 1),
    priced('Cy', 120, 0.1),
  ]);
  assert.equal(cheap.title, 'Bea costs 95% less than Ada'); // Cy is too far behind to compare.
  assert.match(costSummary([priced('Ada', 170, 1)]).title, /best and the cheapest/);
  const farCheaper = costSummary([priced('Ada', 170, 1), priced('Cy', 120, 0.1)]);
  assert.equal(farCheaper.title, 'No close rival costs much less than Ada'); // Cy is cheaper.

  const best = [
    { date: '2025-01-01', name: 'Ada', company: 'openai', overall: 140 },
    { date: '2025-04-01', name: 'Bea', company: 'openai', overall: 150 },
  ];
  const open = [{ date: '2025-07-01', name: 'Cy', company: 'meta', overall: 145 }];
  assert.equal(gapSummary(best, open).title, 'Open models are about three months behind');
  assert.match(gapSummary(best, best).title, /best model is an open one/);
});

test('a story about a listed model joins it, and other launches are features', () => {
  const model = {
    date: '2026-01-05',
    name: 'Claude Opus 9',
    company: 'anthropic',
    is_open: false,
    read_price: 1,
    written_price: 2,
  };
  const about = launch('Anthropic’s Claude Opus 9 arrives', 'a');
  const feature = launch('ChatGPT learns to draw', 'b');
  const news = mixNews({ ...report, newest: [model] }, [about, feature]);
  assert.deepEqual(
    news.map((item) => [item.model?.name, item.launch?.story.id, item.company]),
    [
      [undefined, 'b', 'openai'],
      ['Claude Opus 9', 'a', 'anthropic'],
    ],
  );
});

test('the two numbers at the end of Over time never touch', () => {
  const one = [{ date: '2025-01-01', name: 'Ada', company: 'openai', overall: 160 }];
  const other = [{ date: '2025-01-01', name: 'Bea', company: 'meta', overall: 159.8 }];
  const heights = [
    ...timeChart(one, other, { width: 335, textSize: 13 }).matchAll(
      /chart__name"[^>]* y="([\d.]+)"/g,
    ),
  ].map((match) => Number(match[1]));
  assert.ok((heights[1] ?? 0) - (heights[0] ?? 0) >= 13);
});
