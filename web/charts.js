/*
 * Draws the two charts on the Models tab as SVG markup. Each is drawn at the phone's own width
 * and text size, and every number in it also appears in the list below it.
 */

import { dotRadius, placeLabels } from './label-places.js';
import { escapeText, shortDate, today } from './text.js';

/** @typedef {import('./types').PricedModel} PricedModel */
/** @typedef {import('./types').RecordScore} RecordScore */
/** @typedef {{width: number, textSize: number}} ChartSize in pixels */

const widestChart = 600;
const pageMargins = 40; // both sides of --page-margin in design/tokens.css
const largestText = 16; // larger names would not all fit, and the list below grows without a limit
const usualRootSize = 17;
const labelSize = 13;

/** Follows the phone's width and its text size setting. @returns {ChartSize} */
export function chartSize() {
  const page = document.documentElement;
  const rootSize = parseFloat(getComputedStyle(page).fontSize) || usualRootSize;
  return {
    width: Math.min(page.clientWidth - pageMargins, widestChart),
    textSize: Math.min((labelSize * rootSize) / usualRootSize, largestText),
  };
}

/** A shorter name for tight spaces: "Mistral 5 Flash Preview" becomes "Mistral 5 Flash". @param {string} name */
export const shortName = (name) =>
  name.replace(/ (Preview|\d{4})$/, '').replace(/^(Amazon|Tencent) /, '');

/** @param {number} value */
const round = (value) => Math.round(value * 10) / 10;

/** Text sits on its baseline, a little above the bottom of its box. @param {number} middle @param {number} textSize */
const baseline = (middle, textSize) => round(middle + textSize * 0.36);

/**
 * Horizontal lines with their scores on the left.
 * @param {number[]} scores
 * @param {(score: number) => number} toY
 * @param {number} left
 * @param {number} right
 * @param {number} textSize
 */
const scoreLines = (scores, toY, left, right, textSize) =>
  scores
    .map(
      (score) => `
        <line class="chart__rule" x1="${left}" x2="${right}" y1="${round(toY(score))}" y2="${round(toY(score))}"/>
        <text class="chart__scale" x="0" y="${baseline(toY(score), textSize)}">${score}</text>`,
    )
    .join('');

/** Round scores that cover all the values. @param {number[]} values */
function scoreSteps(values) {
  const step = Math.max(...values) - Math.min(...values) > 35 ? 10 : 5;
  const lowest = Math.floor((Math.min(...values) - 1) / step) * step;
  const highest = Math.ceil((Math.max(...values) + 1) / step) * step;
  return Array.from({ length: (highest - lowest) / step + 1 }, (_, index) => lowest + index * step);
}

const priceSteps = [0.03, 0.1, 0.3, 1, 3, 10, 30, 100, 300];

/** "$20", "$1.50" or "30¢" @param {number} dollars */
const shortPrice = (dollars) => (dollars < 1 ? `${Math.round(dollars * 100)}¢` : `$${dollars}`);

/** A name starts or ends next to its dot or line, since its box is a little wider than the text. @param {import('./label-places.js').PlacedLabel} label */
function sideways({ x, box, line }) {
  const gap = line ? 3 : 0;
  if (x <= box.left) return `x="${round(box.left + gap)}"`;
  if (x >= box.right) return `text-anchor="end" x="${round(box.right - gap)}"`;
  return `text-anchor="middle" x="${round((box.left + box.right) / 2)}"`;
}

/**
 * Overall score against price. Better models are higher, and cheaper ones are further left.
 * @param {PricedModel[]} models best first
 * @param {ChartSize} size
 */
export function costChart(models, { width, textSize }) {
  const left = round(textSize * 2.4);
  const height = Math.round(textSize * 28);
  const bottom = height - textSize * 3.4;
  const scores = scoreSteps(models.map((model) => model.overall));
  const [lowest = 0, highest = 1] = [scores[0], scores.at(-1)];
  const prices = models.map((model) => model.written_price);
  const cheapest = Math.log(Math.min(...prices) / 1.5);
  const dearest = Math.log(Math.max(...prices) * 1.5);

  const toX = (/** @type {number} */ price) =>
    left + ((Math.log(price) - cheapest) / (dearest - cheapest)) * (width - left);
  const toY = (/** @type {number} */ score) =>
    bottom - ((score - lowest) / (highest - lowest)) * (bottom - textSize);

  const points = models.map((model) => ({
    x: toX(model.written_price),
    y: toY(model.overall),
    text: shortName(model.name),
    isOpen: model.is_open,
  }));
  const area = { left, top: 0, right: width, bottom };
  const labels = placeLabels(points, area, textSize);
  const middle = round((left + width) / 2);

  return `
    <svg class="chart" viewBox="0 0 ${width} ${height}" font-size="${textSize}" role="img"
      aria-label="Overall score against price. The list below has every number.">
      ${scoreLines(scores, toY, left, width, textSize)}
      ${priceSteps
        .filter((price) => toX(price) > left + textSize && toX(price) < width - textSize)
        .map(
          (price) =>
            `<text class="chart__scale" text-anchor="middle" x="${round(toX(price))}" y="${round(bottom + textSize * 1.5)}">${shortPrice(price)}</text>`,
        )
        .join('')}
      <text class="chart__scale" text-anchor="middle" x="${middle}" y="${round(height - textSize * 0.4)}">Price per million tokens written</text>
      ${labels.map(({ line }) => (line ? `<line class="chart__pointer" x1="${round(line.x1)}" y1="${round(line.y1)}" x2="${round(line.x2)}" y2="${round(line.y2)}"/>` : '')).join('')}
      ${points.map(({ x, y, isOpen }) => `<circle class="chart__dot ${isOpen ? 'is-open' : ''}" cx="${round(x)}" cy="${round(y)}" r="${isOpen ? dotRadius - 1 : dotRadius}"/>`).join('')}
      ${labels
        .map(
          (label) =>
            `<text class="chart__name" ${sideways(label)} y="${baseline((label.box.top + label.box.bottom) / 2, textSize)}">${escapeText(label.text)}</text>`,
        )
        .join('')}
    </svg>
    ${labels.length < points.length ? '<p class="chart-key">Some names didn’t fit here. The list below has them all.</p>' : ''}`;
}

/**
 * The best score so far, for all models and for open ones.
 * @param {RecordScore[]} best oldest first
 * @param {RecordScore[]} open oldest first
 * @param {ChartSize} size
 */
export function timeChart(best, open, { width, textSize }) {
  const left = round(textSize * 2.4);
  const right = round(width - textSize * 2.6);
  const height = Math.round(textSize * 20);
  const bottom = height - textSize * 2;
  const scores = scoreSteps([...best, ...open].map((record) => record.overall));
  const [lowest = 0, highest = 1] = [scores[0], scores.at(-1)];
  const toTime = (/** @type {string} */ date) => Date.parse(`${date}T12:00:00`);
  const start = toTime(best[0]?.date ?? today());
  const now = Math.max(Date.now(), start + 1);

  const toX = (/** @type {number} */ time) =>
    left + ((time - start) / (now - start)) * (right - left);
  const toY = (/** @type {number} */ score) =>
    bottom - ((score - lowest) / (highest - lowest)) * (bottom - textSize);

  /** A record stands until the next one, so the line goes along and then up. @param {RecordScore[]} records */
  const steps = (records) =>
    records
      .map(({ date, overall }, index) => {
        const [x, y] = [round(toX(Math.max(toTime(date), start))), round(toY(overall))];
        return index ? `H${x}V${y}` : `M${x} ${y}`;
      })
      .join('') + `H${right}`;

  const [bestNow, openNow] = [best.at(-1)?.overall ?? 0, open.at(-1)?.overall ?? 0];
  const bestY = toY(bestNow);
  // The two numbers at the end keep a line of text between them, however close they are.
  const openY = Math.max(toY(openNow), bestY + textSize * 1.3);
  const years = [];
  for (let year = new Date(start).getFullYear() + 1; toTime(`${year}-01-01`) < now; year += 1) {
    const x = toX(toTime(`${year}-01-01`));
    // Room for the words on either side.
    if (x > left + textSize * 5 && x < right - textSize * 4) years.push({ year, x });
  }

  return `
    <svg class="chart" viewBox="0 0 ${width} ${height}" font-size="${textSize}" role="img"
      aria-label="The best score so far. All models reached ${Math.round(bestNow)}, and open models ${Math.round(openNow)}.">
      ${scoreLines(scores, toY, left, right, textSize)}
      <path class="chart__line" d="${steps(best)}"/>
      <path class="chart__line is-open" d="${steps(open)}"/>
      <text class="chart__name" x="${round(right + 6)}" y="${baseline(bestY, textSize)}">${Math.round(bestNow)}</text>
      <text class="chart__name" x="${round(right + 6)}" y="${baseline(openY, textSize)}">${Math.round(openNow)}</text>
      <text class="chart__scale" x="${left}" y="${round(height - textSize * 0.4)}">${shortDate(best[0]?.date ?? today()).split(' ')[0]} ${new Date(start).getFullYear()}</text>
      ${years.map(({ year, x }) => `<text class="chart__scale" text-anchor="middle" x="${round(x)}" y="${round(height - textSize * 0.4)}">${year}</text>`).join('')}
      <text class="chart__scale" text-anchor="end" x="${right}" y="${round(height - textSize * 0.4)}">Now</text>
    </svg>`;
}
