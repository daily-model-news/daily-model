/* Today's front page. Past editions use the same layout, with a back bar on top. */

import { icon } from '../design/icons.js';
import {
  groupHeading,
  leadStory,
  sectionStrip,
  sections,
  storyRow,
  swipeRow,
  topBar,
  wideStory,
} from '../parts.js';
import { escapeText, longDate, shortDate } from '../text.js';

/** @typedef {import('../types').Edition} Edition */
/** @typedef {import('../types').Story} Story */
/** @typedef {import('../types').ArchiveEntry} ArchiveEntry */

const wideTopStories = 2; // below the lead story
const smallTopStories = 4;
const fewestToSwipe = 3;

/** @param {import('../types').ScreenContext} context */
export function todayScreen({ edition, archive, notice }) {
  const filledSections = edition.stories.map((story) => story.section);
  return `
    ${notice ? `<p class="notice-bar" role="status">${escapeText(notice)}</p>` : ''}
    ${dayBar(edition.date, archive)}
    ${sectionStrip('today', filledSections)}
    ${frontPage(edition, true)}
    <footer class="edition-end">
      <p>That’s the edition</p>
      <small>The next one opens at midnight, and fills up by morning.</small><br>
      <a class="text-link" href="#archive">Past editions</a>
    </footer>`;
}

/** @param {Edition} edition @param {ArchiveEntry[]} archive */
export const pastEditionScreen = (edition, archive) => `
  ${topBar('archive', 'Past editions')}
  ${dayBar(edition.date, archive)}
  ${frontPage(edition, false)}
  <footer class="edition-end"><p>End of this edition</p></footer>`;

/** The date, between arrows to the days on either side. @param {string} date @param {ArchiveEntry[]} archive */
const dayBar = (date, archive) => `
  <div class="day-bar">
    ${dayArrow(olderDay(date, archive), 'back', 'Earlier')}
    <h1 class="day-bar__date" tabindex="-1">${longDate(date)}</h1>
    ${dayArrow(newerDay(date, archive), 'forward', 'Later', archive[0]?.date)}
  </div>`;

/** The archive lists the newest day first. @param {string} date @param {ArchiveEntry[]} archive */
export const olderDay = (date, archive) => archive.find((entry) => entry.date < date)?.date;

/** @param {string} date @param {ArchiveEntry[]} archive */
const newerDay = (date, archive) => archive.findLast((entry) => entry.date > date)?.date;

/** The newest day is always Today. @param {string | undefined} date @param {string} iconName @param {string} label @param {string} [newest] */
function dayArrow(date, iconName, label, newest) {
  if (!date) return '<span></span>'; // keeps the date centered
  const route = date === newest ? 'today' : `edition-${date}`;
  return `<a class="day-bar__arrow" href="#${escapeText(route)}"
    aria-label="${label}: ${shortDate(date)}">${icon(iconName)}</a>`;
}

/**
 * Pictures lead and words follow: the lead story, more top stories, then a group for each
 * section. Stories without a picture gather at the end as headlines.
 * @param {Edition} edition
 * @param {boolean} linksToSections past editions have no section screens of their own
 */
function frontPage({ date, stories, lead_id }, linksToSections) {
  const lead = stories.find((story) => story.id === lead_id) ?? stories[0];
  if (!lead) return '';
  const pictured = stories.filter((story) => story !== lead && story.picture);
  const inBrief = stories.filter((story) => story !== lead && !story.picture);
  const wide = pictured.slice(0, wideTopStories);
  const small = pictured.slice(wideTopStories, wideTopStories + smallTopStories);
  const others = pictured.slice(wideTopStories + smallTopStories);

  return `
    ${leadStory(lead, date)}
    ${wide.map((story) => wideStory(story, date)).join('')}
    ${small.map((story) => storyRow(story, date)).join('')}
    ${sections
      .map(({ id, name }) => {
        const group = others.filter((story) => story.section === id);
        if (!group.length) return '';
        return groupHeading(name, linksToSections ? `section-${id}` : '') + groupOf(group, date);
      })
      .join('')}
    ${
      inBrief.length
        ? groupHeading('In brief') + inBrief.map((story) => storyRow(story, date)).join('')
        : ''
    }`;
}

/** Enough stories make a row to swipe. Fewer are easier to see one under another. @param {Story[]} group @param {string} date */
function groupOf(group, date) {
  if (group.length >= fewestToSwipe) return swipeRow(group, date);
  return group.map((story) => storyRow(story, date, { label: '' })).join('');
}
