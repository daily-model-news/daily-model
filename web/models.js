/*
 * The facts behind the Models tab. collector/model_report.py updates them several times a day.
 * They are public, so unlike the news they aren't locked.
 */

import { loadEdition } from './editions.js';
import { companies } from './interests.js';
import { LockedError } from './lock.js';
import { isAbout } from './matching.js';
import { today } from './text.js';

/** @typedef {import('./types').ArchiveEntry} ArchiveEntry */
/** @typedef {import('./types').DatedStory} DatedStory */
/** @typedef {import('./types').ModelReport} ModelReport */
/** @typedef {import('./types').NewsItem} NewsItem */

const featureDays = 14;

/** @type {ModelReport | undefined} */
let report;

/** @returns {Promise<ModelReport>} */
export const loadModels = async () => report ?? refreshModels();

/** Looks for newer facts. The service worker answers with its copy when offline. @returns {Promise<ModelReport>} */
export async function refreshModels() {
  const response = await fetch('data/models.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`The models answered ${response.status}`);
  /** @type {ModelReport} */
  const newest = await response.json();
  report = newest;
  return newest;
}

export const companyName = (/** @type {string} */ id) =>
  companies.find((company) => company.id === id)?.name ?? '';

/** Launch stories from the last two weeks that name a company in the headline. @param {ArchiveEntry[]} archive */
export async function loadLaunches(archive) {
  const oldest = today(new Date(Date.now() - featureDays * 86_400_000));
  const recent = archive.filter(({ date }) => date >= oldest);
  const results = await Promise.allSettled(recent.map(({ date }) => loadEdition(date)));
  /** @type {DatedStory[]} */
  const launches = [];
  for (const result of results) {
    if (result.status === 'rejected') {
      if (result.reason instanceof LockedError) throw result.reason;
      continue; // One day that won't load shouldn't hide the others.
    }
    const { date, stories } = result.value;
    for (const story of stories) {
      if (story.section === 'launches' && makerOf(story)) launches.push({ story, date });
    }
  }
  return launches;
}

/** The first company the headline names. A summary mentions too many in passing. @param {import('./types').Story} story */
const makerOf = (story) =>
  companies.find((company) => isAbout({ ...story, summary: '', links: [] }, company));

/**
 * New models and new features together, newest first. A launch story about a listed model
 * belongs to that model, so the same news never appears twice.
 * @param {ModelReport} report
 * @param {DatedStory[]} launches
 * @returns {NewsItem[]}
 */
export function mixNews({ newest }, launches) {
  const told = new Set();
  const models = newest.map((model) => {
    const launch = launches.find(({ story }) => mentions(story.headline, model.name));
    if (launch) told.add(launch.story.id);
    return { date: model.date, company: model.company, model, launch };
  });
  const features = launches
    .filter(({ story }) => !told.has(story.id))
    .map((launch) => ({ date: launch.date, company: makerOf(launch.story)?.id ?? '', launch }));
  return [...models, ...features].sort((a, b) => b.date.localeCompare(a.date));
}

/** Finds "GPT-6.3 Astra" but not the start of "GPT-6.3 Astra Mini". @param {string} headline @param {string} name */
function mentions(headline, name) {
  const plain = (/** @type {string} */ text) => ` ${text.toLowerCase().replace(/[\s-]+/g, ' ')} `;
  return plain(headline.replace(/[’']s\b|[,.:;?!](?=\s|$)/g, '')).includes(plain(name));
}
