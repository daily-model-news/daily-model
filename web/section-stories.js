/*
 * The stories on a section's screen. A quiet day leaves a section nearly empty, so stories from
 * the days before follow today's until there are enough.
 */

import { loadEdition } from './editions.js';
import { pause } from './text.js';

/** @typedef {import('./types').DatedStory} DatedStory */
/** @typedef {import('./types').ScreenContext} ScreenContext */

const fewestStories = 5;
const mostDaysBack = 14;
const longestWait = 200; // milliseconds, enough for editions this phone has already opened

// What each section last showed, so "next story" can follow it.
/** @type {Map<string, DatedStory[]>} */
const listed = new Map();
export const listSectionStories = (/** @type {string} */ id) => listed.get(id) ?? [];

/** @type {Map<string, Promise<void>>} */
const filling = new Map();

/**
 * Today's stories, with older ones if they are quick to load. Today's never wait for the rest.
 * @param {ScreenContext} context
 * @param {string} id
 * @param {(date: string) => Promise<import('./types').Edition>} [load]
 */
export async function openSection(context, id, load = loadEdition) {
  const stories = storiesIn(context.edition, id);
  listed.set(id, stories);
  const filled = addOlderStories(stories, context, id, load);
  filling.set(id, filled);
  await Promise.race([filled, pause(longestWait)]);
  return [...stories];
}

/** The same list once every older story has arrived. @param {string} id */
export async function whenSectionIsFull(id) {
  await filling.get(id);
  return listSectionStories(id);
}

/** @param {DatedStory[]} stories @param {ScreenContext} context @param {string} id @param {(date: string) => Promise<import('./types').Edition>} load */
async function addOlderStories(stories, { edition, archive }, id, load) {
  const older = archive.filter(({ date }) => date < edition.date).slice(0, mostDaysBack);
  for (const { date } of older) {
    if (stories.length >= fewestStories) return;
    try {
      const known = new Set(stories.map(({ story }) => story.id));
      const more = storiesIn(await load(date), id).filter(({ story }) => !known.has(story.id));
      stories.push(...more.slice(0, fewestStories - stories.length));
    } catch {
      // One day that won't load or open shouldn't hide the others. Today's edition has already
      // shown that the passcode is right.
    }
  }
}

/** @param {import('./types').Edition} edition @param {string} id @returns {DatedStory[]} */
const storiesIn = ({ date, stories }, id) =>
  stories.filter((story) => story.section === id).map((story) => ({ story, date }));
