/*
 * Finds the followed stories in past editions, a week at a time. Older weeks load
 * only when the reader reaches them, so years of editions never slow the first screen.
 */

import { loadEdition } from './editions.js';
import { listInterests } from './interests.js';
import { LockedError } from './lock.js';
import { isAbout } from './matching.js';

/** @typedef {import('./types').ArchiveEntry} ArchiveEntry */
/** @typedef {import('./types').FollowedStory} FollowedStory */

const daysPerStep = 7;

// How far back each list has been opened, so returning to it shows the same stories.
/** @type {Map<string, number>} */
const daysOpened = new Map();

// The stories on the last list drawn, so "next story" can follow it.
/** @type {FollowedStory[]} */
let listed = [];
export const listFollowedStories = () => listed;

/** The interest an address names, or all of them. @param {string} id as it appears in the address */
export const interestsFor = (id) =>
  listInterests().filter((interest) => !id || encodeURIComponent(interest.id) === id);

/** What was opened before, or the first week. @param {ArchiveEntry[]} archive @param {string} id */
export async function openFeed(archive, id) {
  listed = [];
  const days = daysOpened.get(id) ?? daysPerStep;
  daysOpened.set(id, 0);
  return openOlder(archive, id, days);
}

/**
 * @param {ArchiveEntry[]} archive newest first
 * @param {string} id
 * @param {number} [days]
 */
export async function openOlder(archive, id, days = daysPerStep) {
  const start = daysOpened.get(id) ?? 0;
  const entries = archive.slice(start, start + days);
  const results = await Promise.allSettled(entries.map((entry) => loadEdition(entry.date)));
  const failures = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason] : [],
  );
  const locked = failures.find((problem) => problem instanceof LockedError);
  if (locked) throw locked;

  const interests = interestsFor(id);
  const known = new Set(listed.map(({ story }) => story.id));
  /** @type {FollowedStory[]} */
  const found = [];
  for (const result of results) {
    if (result.status === 'rejected') continue;
    const { date, stories } = result.value;
    for (const story of stories) {
      const interest = interests.find((item) => isAbout(story, item));
      if (interest && !known.has(story.id)) found.push({ story, date, interest: interest.name });
      if (interest) known.add(story.id);
    }
  }
  listed = [...listed, ...found];
  daysOpened.set(id, start + entries.length);
  return {
    found,
    // The day to look before, or nothing once every edition has been read.
    olderThan: archive[start + days] ? (entries.at(-1)?.date ?? '') : '',
    isIncomplete: failures.length > 0,
  };
}
