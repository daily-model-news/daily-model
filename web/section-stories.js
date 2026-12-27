/*
 * The stories on a section's screen. A quiet day leaves a section nearly empty, so stories from
 * the days before follow today's until there are enough.
 */

import { loadEdition } from './editions.js';
import { LockedError } from './lock.js';

/** @typedef {import('./types').DatedStory} DatedStory */
/** @typedef {import('./types').ScreenContext} ScreenContext */

const fewestStories = 5;
const mostDaysBack = 14;

// The stories on the last section drawn, so "next story" can follow it.
/** @type {DatedStory[]} */
let listed = [];
export const listSectionStories = () => listed;

/**
 * All of today's stories, then the newest older ones.
 * @param {ScreenContext} context
 * @param {string} id
 * @param {(date: string) => Promise<import('./types').Edition>} [load]
 */
export async function openSection({ edition, archive }, id, load = loadEdition) {
  const found = storiesIn(edition, id);
  const older = archive.filter(({ date }) => date < edition.date).slice(0, mostDaysBack);
  for (const { date } of older) {
    if (found.length >= fewestStories) break;
    try {
      const known = new Set(found.map(({ story }) => story.id));
      const more = storiesIn(await load(date), id).filter(({ story }) => !known.has(story.id));
      found.push(...more.slice(0, fewestStories - found.length));
    } catch (problem) {
      if (problem instanceof LockedError) throw problem;
      // One day that won't load shouldn't hide the others.
    }
  }
  listed = found;
  return found;
}

/** @param {import('./types').Edition} edition @param {string} id @returns {DatedStory[]} */
const storiesIn = ({ date, stories }, id) =>
  stories.filter((story) => story.section === id).map((story) => ({ story, date }));
