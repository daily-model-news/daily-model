/* The Models tab: how models compare, what they cost, how they improved, and what is new. */

import { chartSize, costChart, timeChart } from '../charts.js';
import { companySymbol } from '../design/company-symbols.js';
import { icon } from '../design/icons.js';
import { companyName, mixNews } from '../models.js';
import { emptyMessage, pills, screenTitle, storyRoute, strip } from '../parts.js';
import { isRead } from '../read-stories.js';
import { escapeText, shortDate } from '../text.js';

/** @typedef {import('../types').DatedStory} DatedStory */
/** @typedef {import('../types').ModelReport} ModelReport */
/** @typedef {import('../types').NewsItem} NewsItem */
/** @typedef {import('../types').PricedModel} PricedModel */
/** @typedef {import('../types').RankedGroup} RankedGroup */
/** @typedef {import('../types').RecordScore} RecordScore */

const similarScore = 15; // points below the best that still count as a close alternative
const recordsListed = 8;

const views = [
  { route: 'models', name: 'Compare' },
  { route: 'models-cost', name: 'Cost' },
  { route: 'models-time', name: 'Over time' },
  { route: 'models-new', name: 'What’s new' },
];
const newsViews = [
  { route: 'models-new', name: 'All' },
  { route: 'models-releases', name: 'Models' },
  { route: 'models-features', name: 'Features' },
];

/** Whether an address needs the news too. @param {string} id */
export const showsNews = (id) => ['new', 'releases', 'features'].includes(id);

/** @param {string} id the part of the address after "models-" @param {ModelReport} report @param {DatedStory[]} launches */
export function modelsScreen(id, report, launches) {
  if (id === 'cost') return viewStrip('models-cost') + costView(report);
  if (id === 'time') return viewStrip('models-time') + timeView(report);
  if (showsNews(id)) return viewStrip('models-new') + newsView(id, report, launches);
  return viewStrip('models') + compareView(id, report);
}

const viewStrip = (/** @type {string} */ route) => strip('Models', views, route);

/* Compare */

/** @param {string} id @param {ModelReport} report */
function compareView(id, report) {
  const group = report.groups.find((item) => item.id === id) ?? report.groups[0];
  if (!group) return emptyMessage('Nothing to compare yet', 'Try again later.', 'models');
  const links = report.groups.map((item) => ({ route: `models-${item.id}`, name: item.name }));
  return `
    ${pills('Kind of task', links, `models-${group.id}`)}
    ${screenTitle(leaderTitle(group))}
    <p class="chart-note">${escapeText(group.covers)}. The score is how often a model beats the other leading ones, out of 100.</p>
    ${openKey}
    <ol class="model-list">
      ${group.ranked
        .map(
          ({ name, company, is_open, score, tests }) => `
            <li class="model-row">
              ${companySymbol(company)}
              ${modelName(name, is_open, `${companyName(company)} · ${tests} of ${group.test_count} tests`)}
              <b class="model-row__number">${Number(score)}</b>
              ${scoreBar(score, is_open)}
            </li>`,
        )
        .join('')}
    </ol>
    <footer class="chart-source">
      ${group.too_new.length ? `<p>Not ranked here yet, with fewer than two of these tests: ${escapeText(group.too_new.map(plainName).join(', '))}.</p>` : ''}
      <p>Each company’s highest scorer among models with at least two of these tests. The Daily Model works out this ranking from Epoch AI’s results.</p>
      ${credit(report)}
    </footer>`;
}

/** @param {RankedGroup} group */
export function leaderTitle({ name, ranked }) {
  const task = name.toLowerCase();
  const leaders = ranked.filter((model) => model.score === ranked[0]?.score);
  const names = leaders.map((model) => plainName(model.name));
  if (names.length === 1) return `${names[0]} leads in ${task}`;
  if (names.length === 2) return `${names[0]} and ${names[1]} tie in ${task}`;
  return `${names.length} models tie in ${task}`;
}

/** Leaves out "Preview", which says nothing about the model. @param {string} name */
const plainName = (name) => name.replace(/ Preview$/, '');

/** @param {number} score @param {boolean} isOpen */
const scoreBar = (score, isOpen) => `
  <svg class="score-bar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true">
    <rect class="score-bar__track" width="100" height="1"/>
    <rect class="score-bar__fill ${isOpen ? 'is-open' : ''}" width="${Number(score)}" height="1"/>
  </svg>`;

/* Parts shared by the views */

/** A model's name, the open mark, and a line below. @param {string} name @param {boolean} isOpen @param {string} detail @param {boolean} [isReadStory] */
const modelName = (name, isOpen, detail, isReadStory = false) => `
  <span class="model-row__words">
    <span class="model-row__name">${isOpen ? withOpenMark(plainName(name)) : escapeText(plainName(name))}${isReadStory ? readNote : ''}</span>
    <small>${escapeText(detail)}</small>
  </span>`;

/** Keeps the mark on the same line as the last word. @param {string} name */
function withOpenMark(name) {
  const words = name.split(' ');
  const last = words.pop() ?? '';
  return `${escapeText(words.join(' '))} <span class="stays-together">${escapeText(last)}${openMark}</span>`;
}

const readNote = '<span class="for-voiceover"> (read)</span>';

const openMark = `<span class="open-mark" role="img" aria-label="Open model">${icon('open')}</span>`;

const openKey = `
  <p class="chart-key"><span>${openMark} Open: anyone can download it</span></p>`;

/** @param {ModelReport} report */
const credit = ({ updated }) => `
  <p>Scores from <a class="inline-link" href="https://epoch.ai/benchmarks" target="_blank" rel="noopener noreferrer">Epoch AI</a> (CC BY). Prices from <a class="inline-link" href="https://models.dev" target="_blank" rel="noopener noreferrer">models.dev</a>. Last changed ${shortDate(updated)}.</p>`;

/* Cost */

/** @param {ModelReport} report */
function costView(report) {
  const { title, note } = costSummary(report.priced);
  return `
    ${screenTitle(title)}
    <p class="chart-note">${escapeText(note)}</p>
    ${dotKey}
    ${costChart(report.priced, chartSize())}
    <h2 class="group-heading">Price per million tokens</h2>
    <p class="chart-note">A token is about three quarters of a word. You pay for what a model reads and for what it writes.</p>
    <div class="price-table-place"><table class="price-table">
      <thead><tr><th scope="col">Model</th><th scope="col">Score</th><th scope="col">Read</th><th scope="col">Written</th></tr></thead>
      <tbody>${report.priced.map(priceRow).join('')}</tbody>
    </table></div>
    <footer class="chart-source">
      <p>Each company’s best model that has a price. A model that writes more to do the same task costs more than its price suggests.</p>
      ${credit(report)}
    </footer>`;
}

const dotKey = `
  <p class="chart-key">
    <span><i class="key-dot"></i>Closed</span>
    <span><i class="key-dot is-open"></i>Open ${openMark}</span>
  </p>`;

const scale = 'Epoch AI’s overall scale, which isn’t out of 100';

/** Compares the best model with the cheapest one that comes close. @param {PricedModel[]} models best first */
export function costSummary(models) {
  const best = models[0];
  if (!best) return { title: 'What models cost', note: '' };
  const close = models.filter((model) => best.overall - model.overall <= similarScore);
  const cheapest = close.reduce((a, b) => (b.written_price < a.written_price ? b : a));
  const saving = Math.round((1 - cheapest.written_price / best.written_price) * 100);
  const [name, bestName] = [plainName(cheapest.name), plainName(best.name)];
  if (saving <= 0) {
    // A weaker model can still cost less, even when no close one does.
    const isCheapest = models.every((model) => model.written_price >= best.written_price);
    return {
      title: isCheapest
        ? `${bestName} is the best and the cheapest`
        : `No close rival costs much less than ${bestName}`,
      note: `It scores ${Math.round(best.overall)} on ${scale}.`,
    };
  }
  return {
    title: `${name} costs ${saving}% less than ${bestName}`,
    note: `It scores ${Math.round(cheapest.overall)} against ${Math.round(best.overall)} on ${scale}. Prices here are for what a model writes.`,
  };
}

/** @param {PricedModel} model */
const priceRow = (model) => `
  <tr>
    <th scope="row">
      <span class="price-table__model">${companySymbol(model.company)}
        ${modelName(model.name, model.is_open, companyName(model.company) + (model.is_makers_price ? '' : ' · reseller’s price'))}
      </span>
    </th>
    <td>${Math.round(model.overall)}</td>
    <td>${price(model.read_price)}</td>
    <td>${price(model.written_price)}</td>
  </tr>`;

const price = (/** @type {number} */ dollars) => `$${Number(dollars).toFixed(2)}`;

/* Over time */

/** @param {ModelReport} report */
function timeView(report) {
  const { title, note } = gapSummary(report.best_records, report.open_records);
  const latest = report.best_records.slice(-recordsListed).reverse();
  return `
    ${screenTitle(title)}
    <p class="chart-note">${escapeText(note)}</p>
    <p class="chart-key">
      <span><i class="key-line"></i>Best model</span>
      <span><i class="key-line is-open"></i>Best open model ${openMark}</span>
    </p>
    ${timeChart(report.best_records, report.open_records, chartSize())}
    <h2 class="group-heading">Latest record holders</h2>
    <ol class="model-list">
      ${latest
        .map(
          ({ date, name, company, overall }) => `
            <li class="model-row">
              ${companySymbol(company)}
              ${modelName(name, false, `${companyName(company)} · ${monthAndYear(date)}`)}
              <b class="model-row__number">${Math.round(overall)}</b>
            </li>`,
        )
        .join('')}
    </ol>
    <footer class="chart-source">
      <p>This is Epoch AI’s overall score, which combines many tests. It isn’t out of 100.</p>
      ${credit(report)}
    </footer>`;
}

const monthAndYear = (/** @type {string} */ day) =>
  new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** How long the best open model took to reach what the best model had already done. @param {RecordScore[]} best @param {RecordScore[]} open */
export function gapSummary(best, open) {
  const openNow = open.at(-1);
  const passed = openNow && best.find((record) => record.overall >= openNow.overall);
  if (!openNow || !passed) return { title: 'How models have improved', note: '' };
  if (passed.name === openNow.name) {
    return {
      title: 'The best model is an open one',
      note: `${plainName(openNow.name)} scores ${Math.round(openNow.overall)}.`,
    };
  }
  const days = (Date.parse(openNow.date) - Date.parse(passed.date)) / 86_400_000;
  const months = Math.max(1, Math.round(days / 30.4));
  const count = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][
    months - 1
  ];
  return {
    title: `Open models are about ${count ?? months} ${months === 1 ? 'month' : 'months'} behind`,
    note: `${plainName(openNow.name)}, the best open model, scored ${Math.round(openNow.overall)} in ${monthAndYear(openNow.date)}. ${plainName(passed.name)} did as well in ${monthAndYear(passed.date)}.`,
  };
}

/* What's new */

/** @param {string} id @param {ModelReport} report @param {DatedStory[]} launches */
function newsView(id, report, launches) {
  const items = mixNews(report, launches).filter(
    (item) => id === 'new' || Boolean(item.model) === (id === 'releases'),
  );
  const days = [...new Set(items.map((item) => item.date))];
  return `
    ${pills('What’s new', newsViews, `models-${id}`)}
    <h1 class="for-voiceover" tabindex="-1">What’s new</h1>
    ${days
      .map(
        (day) => `
          <h2 class="day-heading">${shortDate(day)}</h2>
          <ul class="model-list">${items
            .filter((item) => item.date === day)
            .map(newsRow)
            .join('')}</ul>`,
      )
      .join('')}
    ${items.length ? '' : emptyMessage('No new features yet', 'They appear here when a story about one is published.', 'models')}
    <footer class="chart-source">${credit(report)}</footer>`;
}

/** @param {NewsItem} item */
function newsRow({ company, model, launch }) {
  const isReadStory = launch ? isRead(launch.story.id) : false;
  const words = model
    ? modelName(model.name, model.is_open, `New model · ${companyName(company)}${newPrice(model)}`)
    : modelName(
        launch?.story.headline ?? '',
        false,
        `Story · ${companyName(company)}`,
        isReadStory,
      );
  const row = `${companySymbol(company)}${words}`;
  return launch
    ? `<li><a class="model-row ${isReadStory ? 'is-read' : ''}" href="${storyRoute(launch.story, launch.date)}">${row}${icon('forward')}</a></li>`
    : `<li class="model-row">${row}</li>`;
}

/** @param {import('../types').NewModel} model */
const newPrice = ({ written_price }) =>
  written_price === null ? '' : ` · ${price(written_price)} per million tokens written`;
