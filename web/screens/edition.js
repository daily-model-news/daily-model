/* Today's front page. Past editions use the same layout, with a back bar on top. */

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
import { escapeText, longDate } from '../text.js';

/** @typedef {import('../types').Edition} Edition */
/** @typedef {import('../types').Story} Story */

const wideTopStories = 2; // below the lead story
const smallTopStories = 4;
const fewestToSwipe = 3;

/** @param {import('../types').ScreenContext} context */
export function todayScreen({ edition, notice }) {
  const filledSections = edition.stories.map((story) => story.section);
  return `
    ${notice ? `<p class="notice-bar" role="status">${escapeText(notice)}</p>` : ''}
    ${masthead(edition.date)}
    ${sectionStrip('today', filledSections)}
    ${frontPage(edition, true)}
    <footer class="edition-end">
      <p>That’s the edition</p>
      <small>The next one arrives in the morning.</small><br>
      <a class="text-link" href="#archive">Past editions</a>
    </footer>`;
}

/** @param {Edition} edition */
export const pastEditionScreen = (edition) => `
  ${topBar('archive', 'Past editions')}
  ${masthead(edition.date)}
  ${frontPage(edition, false)}
  <footer class="edition-end"><p>End of this edition</p></footer>`;

/** @param {string} date */
const masthead = (date) => `
  <header class="masthead">
    <h1 class="masthead__name" tabindex="-1">The Daily Model</h1>
    <p class="masthead__date">${longDate(date)}</p>
  </header>`;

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
  return group.map((story) => storyRow(story, date, { showSection: false })).join('');
}
