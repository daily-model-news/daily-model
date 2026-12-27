/* The screens that list things: one section, Saved, and Past editions. */

import {
  countStories,
  emptyMessage,
  groupHeading,
  rowList,
  screenTitle,
  sectionName,
  sectionStrip,
  storyRow,
  topBar,
  wideStory,
} from '../parts.js';
import { listSaved } from '../saved-stories.js';
import { longDate, shortDate } from '../text.js';

/** @typedef {import('../types').ScreenContext} ScreenContext */
/** @typedef {import('../types').DatedStory} DatedStory */
/** @typedef {import('../types').Story} Story */

/** @param {ScreenContext} context @param {string} id @param {DatedStory[]} stories today's, then older ones */
export function sectionScreen({ edition }, id, stories) {
  const isToday = (/** @type {DatedStory} */ { date }) => date === edition.date;
  const newest = stories.filter(isToday).map(({ story }) => story);
  return `
    ${sectionStrip(`section-${id}`)}
    ${screenTitle(sectionName(id))}
    ${
      newest.length
        ? storiesInSection(newest, edition.date)
        : emptyMessage('Nothing here today', 'Try another section.')
    }
    ${earlierStories(stories.filter((item) => !isToday(item)))}`;
}

/** The first story with a picture opens the section. @param {Story[]} stories @param {string} date */
function storiesInSection(stories, date) {
  const opener = stories.find((story) => story.picture);
  const others = stories.filter((story) => story !== opener);
  return `
    ${opener ? wideStory(opener, date, { label: '' }) : ''}
    ${others.map((story) => storyRow(story, date, { label: '' })).join('')}`;
}

/** Its own place on the screen, so late ones can be added below today's. @param {DatedStory[]} older */
export const earlierStories = (older) => `
  <div data-earlier>
    ${older.length ? groupHeading('Earlier') + olderRows(older) : ''}
  </div>`;

/** @param {DatedStory[]} older */
export const olderRows = (older) =>
  older
    .map(({ story, date }) => storyRow(story, date, { label: '', note: ` · ${shortDate(date)}` }))
    .join('');

export function savedScreen() {
  const items = listSaved();
  if (!items.length) {
    const advice = 'Tap the bookmark on any story to keep it here.';
    return screenTitle('Saved') + emptyMessage('Nothing saved yet', advice, 'saved');
  }
  const rows = items.map(({ story, date }) =>
    storyRow(story, date, { note: ` · ${shortDate(date)}` }),
  );
  return `${screenTitle('Saved')}${rows.join('')}`;
}

/** @param {ScreenContext} context */
export const archiveScreen = ({ archive }) =>
  topBar('today', 'Today') +
  screenTitle('Past editions') +
  rowList(
    archive.map((entry) => ({
      href: `#edition-${entry.date}`,
      title: longDate(entry.date),
      note: countStories(entry.story_count),
      detail: entry.lead_headline,
    })),
  );
