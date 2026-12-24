/* The screens that list things: Sections, one section, Saved, and Past editions. */

import {
  countStories,
  emptyMessage,
  rowList,
  screenTitle,
  sectionName,
  sectionStrip,
  sections,
  storyRow,
  topBar,
  wideStory,
} from '../parts.js';
import { listSaved } from '../saved-stories.js';
import { longDate, shortDate } from '../text.js';

/** @typedef {import('../types').ScreenContext} ScreenContext */
/** @typedef {import('../types').Story} Story */

/** @param {ScreenContext} context */
export function sectionsScreen({ edition, archive }) {
  const rows = sections.flatMap(({ id, name }) => {
    const stories = edition.stories.filter((story) => story.section === id);
    if (!stories[0]) return [];
    return [
      {
        href: `#section-${id}`,
        title: name,
        note: countStories(stories.length),
        detail: stories[0].headline,
      },
    ];
  });
  const pastEditions = {
    href: '#archive',
    title: 'Past editions',
    note: `${archive.length} kept`,
    detail: 'Every edition since the app began',
  };
  return screenTitle('Sections') + rowList([...rows, pastEditions]);
}

/** @param {ScreenContext} context @param {string} id */
export function sectionScreen({ edition }, id) {
  const stories = edition.stories.filter((story) => story.section === id);
  const filledSections = edition.stories.map((story) => story.section);
  return `
    ${sectionStrip(`section-${id}`, filledSections)}
    ${screenTitle(sectionName(id))}
    ${
      stories.length
        ? storiesInSection(stories, edition.date)
        : emptyMessage('Nothing here today', 'Try another section.', 'sections')
    }`;
}

/** The first story with a picture opens the section. @param {Story[]} stories @param {string} date */
function storiesInSection(stories, date) {
  const opener = stories.find((story) => story.picture);
  const others = stories.filter((story) => story !== opener);
  return `
    ${opener ? wideStory(opener, date, false) : ''}
    ${others.map((story) => storyRow(story, date, { showSection: false })).join('')}`;
}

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
  topBar('sections', 'Sections') +
  screenTitle('Past editions') +
  rowList(
    archive.map((entry) => ({
      href: `#edition-${entry.date}`,
      title: longDate(entry.date),
      note: countStories(entry.story_count),
      detail: entry.lead_headline,
    })),
  );
