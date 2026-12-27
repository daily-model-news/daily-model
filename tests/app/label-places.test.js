/* On the Cost chart, no name may ever cover another name, a dot or the edge. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { costChart, shortName } from '../../web/charts.js';
import { crosses, dotRadius, linesMeet, overlap, placeLabels } from '../../web/label-places.js';

/** @typedef {import('../../web/label-places.js').Point} Point */

/** The same "random" numbers on every run, so a failure can be repeated. @param {number} seed */
function randomNumbers(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

const names = [
  'Claude Opus 5.6',
  'GPT-6.3 Astra',
  'Gemini 4 Neon',
  'Muse Wonder',
  'DeepSeek V4.1 Flash',
  'Mistral 5 Flash',
  'Hy4',
  'Qwen4-Max',
  'Inkling 2 Small',
  'GLM-5.4',
  'MiniMax-M3',
  'Kimi K3.1 Pro',
  'Grok 4.6',
];

/** @param {Point[]} points @param {number} width @param {number} height @param {number} textSize */
function checkEverythingIsClear(points, width, height, textSize) {
  const area = { left: 30, top: 0, right: width, bottom: height };
  const labels = placeLabels(points, area, textSize);
  labels.forEach((label, index) => {
    const { box, line, text } = label;
    assert.ok(box.left >= area.left && box.right <= area.right, `${text} leaves the chart`);
    assert.ok(box.top >= area.top && box.bottom <= area.bottom, `${text} leaves the chart`);
    for (const { x, y } of points) {
      const dot = {
        left: x - dotRadius,
        right: x + dotRadius,
        top: y - dotRadius,
        bottom: y + dotRadius,
      };
      assert.ok(!overlap(box, dot), `${text} covers a dot`);
      if (line && (x !== label.x || y !== label.y)) {
        assert.ok(!crosses(line, dot), `the line to ${text} covers a dot`);
      }
    }
    for (const other of labels.slice(index + 1)) {
      assert.ok(!overlap(box, other.box), `${text} covers ${other.text}`);
      if (line) assert.ok(!crosses(line, other.box), `the line to ${text} covers ${other.text}`);
      if (other.line) assert.ok(!crosses(other.line, box), `a line covers ${text}`);
      if (line && other.line) assert.ok(!linesMeet(line, other.line), 'two lines cross');
    }
  });
  return labels.length;
}

test('names stay clear of each other on many random charts', () => {
  const random = randomNumbers(7);
  for (let chart = 0; chart < 150; chart += 1) {
    const [width, textSize] = [280 + random() * 320, 13 + random() * 7];
    const points = names.map((text) => ({
      x: 40 + random() * (width - 50),
      // Half of the charts crowd every dot into one corner.
      y: 10 + random() * (chart % 2 ? 60 : 230),
      text,
    }));
    checkEverythingIsClear(points, width, 250, textSize);
  }
});

test('a real chart names every model, on every size of phone', () => {
  const saved = readFileSync(new URL('../samples/models.json', import.meta.url), 'utf8');
  /** @type {import('../../web/types').ModelReport} */
  const { priced } = JSON.parse(saved);
  for (const width of [280, 335, 353, 390, 600]) {
    const markup = costChart(priced, { width, textSize: 13 });
    for (const { name } of priced) assert.ok(markup.includes(`>${shortName(name)}<`), name);
  }
});
