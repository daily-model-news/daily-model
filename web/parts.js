/* The design system's components as markup. Styles are in design/components.css. */

import { icon } from './design/icons.js';
import { isRead } from './read-stories.js';
import { isSaved } from './saved-stories.js';
import { escapeText, safeUrl } from './text.js';

/** @typedef {import('./types').Story} Story */

export const sections = [
  // The strip has little room, so a long name can have a shorter one there.
  { id: 'discussions', name: 'What people are saying', shortName: 'Voices' },
  { id: 'launches', name: 'Launches' },
  { id: 'research', name: 'Research' },
  { id: 'engineering', name: 'Engineering' },
  { id: 'business', name: 'Business' },
  { id: 'policy', name: 'Policy' },
  { id: 'more', name: 'More news' },
];

export const sectionName = (/** @type {string} */ id) =>
  sections.find((section) => section.id === id)?.name ?? 'More news';

/** @param {Story} story @param {string} date */
export const storyRoute = (story, date) => `#story-${escapeText(date)}-${escapeText(story.id)}`;

/** @param {Story} story @param {string} date */
export const saveButton = (story, date) => `
  <button class="save-button" data-save="${escapeText(story.id)}" data-date="${escapeText(date)}"
    aria-pressed="${isSaved(story.id)}" aria-label="Save: ${escapeText(story.headline)}">
    ${icon('saved')}
  </button>`;

// A comfortable reading speed, in characters rather than words because it is simpler to count.
const charactersPerMinute = 1_300;

/** The source and reading time, then the save button. @param {Story} story @param {string} date @param {string} [note] */
function sourceLine(story, date, note = '') {
  const length = story.article.join('').length;
  const minutes = Math.max(1, Math.round(length / charactersPerMinute));
  const time = length ? ` · ${minutes} min read` : '';
  return `
    <div class="source-line">
      <span class="source-line__name">${escapeText(story.links[0]?.name ?? '')}</span>
      <span class="source-line__detail">${time}${note}</span>
      ${saveButton(story, date)}
    </div>`;
}

/** A few words above a headline. @param {string} text */
const labelAbove = (text) => (text ? `<p class="story-label">${escapeText(text)}</p>` : '');

/** @param {Story} story @param {string} className @param {'eager' | 'lazy'} [loading] */
export const pictureOf = (story, className, loading = 'lazy') =>
  story.picture
    ? `<img class="${className}" src="${safeUrl(story.picture.url)}" alt="" loading="${loading}" decoding="async"
        width="${Number(story.picture.width)}" height="${Number(story.picture.height)}" referrerpolicy="no-referrer">`
    : '';

/** @param {Story} story @param {string} date */
const headlineLink = (story, date) =>
  `<a href="${storyRoute(story, date)}">${escapeText(story.headline)}${isRead(story.id) ? '<span class="for-voiceover"> (read)</span>' : ''}</a>`;

/** A story that has been opened gets a thin blue line on its left. @param {Story} story */
const readMark = (story) => (isRead(story.id) ? 'is-read' : '');

/** The day's main story, and the only one in a list with a subtitle. @param {Story} story @param {string} date */
export const leadStory = (story, date) => `
  <article class="lead-story ${readMark(story)}">
    ${pictureOf(story, 'wide-picture', 'eager')}
    ${labelAbove(sectionName(story.section))}
    <h2 class="lead-story__headline">${headlineLink(story, date)}</h2>
    ${story.teaser ? `<p class="summary summary--short">${escapeText(story.teaser)}</p>` : ''}
    ${sourceLine(story, date)}
  </article>`;

/**
 * How a story looks in a list. The label is its section unless told otherwise.
 * @typedef {{label?: string, note?: string}} RowOptions
 */

/** A big story: a picture across the page, and a headline. @param {Story} story @param {string} date @param {RowOptions} [options] */
export const wideStory = (story, date, { label = sectionName(story.section), note } = {}) => `
  <article class="story-row ${readMark(story)}">
    ${pictureOf(story, 'wide-picture')}
    ${labelAbove(label)}
    <h3 class="story-row__headline story-row__headline--large">${headlineLink(story, date)}</h3>
    ${sourceLine(story, date, note)}
  </article>`;

/** A smaller story: a headline, with its picture on the right. @param {Story} story @param {string} date @param {RowOptions} [options] */
export const storyRow = (story, date, { label = sectionName(story.section), note } = {}) => `
  <article class="story-row ${readMark(story)}">
    <div class="story-row__body">
      <div class="story-row__words">
        ${labelAbove(label)}
        <h3 class="story-row__headline">${headlineLink(story, date)}</h3>
      </div>
      ${pictureOf(story, 'story-row__picture')}
    </div>
    ${sourceLine(story, date, note)}
  </article>`;

/** Stories side by side, to swipe through. @param {Story[]} stories @param {string} date */
export const swipeRow = (stories, date) => `
  <div class="swipe-row">
    ${stories
      .map(
        (story) => `
          <article class="story-card ${readMark(story)}">
            ${pictureOf(story, 'wide-picture')}
            <h3 class="story-row__headline">${headlineLink(story, date)}</h3>
            ${sourceLine(story, date)}
          </article>`,
      )
      .join('')}
  </div>`;

/** Opens a group of stories. With a route, it also leads to the whole section. @param {string} title @param {string} [route] */
export const groupHeading = (title, route = '') => `
  <h2 class="group-heading">
    ${route ? `<a href="#${escapeText(route)}">${escapeText(title)}${icon('forward')}</a>` : escapeText(title)}
  </h2>`;

/** Links that scroll sideways, with the current one underlined. @param {string} label @param {{route: string, name: string}[]} links @param {string} currentRoute */
export const strip = (label, links, currentRoute) => `
  <nav class="section-strip" aria-label="${label}">
    ${links
      .map(({ route, name }) => {
        const current = route === currentRoute ? 'aria-current="page"' : '';
        return `<a class="section-strip__link" href="#${escapeText(route)}" ${current}>${escapeText(name)}</a>`;
      })
      .join('')}
  </nav>`;

/** Choices within a screen, on one line. @param {string} label @param {{route: string, name: string}[]} links @param {string} currentRoute */
export const pills = (label, links, currentRoute) => `
  <nav class="pill-row" aria-label="${label}">
    ${links
      .map(({ route, name }) => {
        const current = route === currentRoute ? 'aria-current="page"' : '';
        return `<a class="pill" href="#${escapeText(route)}" ${current}><span>${escapeText(name)}</span></a>`;
      })
      .join('')}
  </nav>`;

/** Every section, since older stories fill the quiet ones. @param {string} currentRoute */
export function sectionStrip(currentRoute) {
  const links = sections.map(({ id, name, shortName }) => ({
    route: `section-${id}`,
    name: shortName ?? name,
  }));
  return strip('Sections', [{ route: 'today', name: 'Top stories' }, ...links], currentRoute);
}

/** @param {string} backRoute @param {string} backLabel @param {string} [action] */
export const topBar = (backRoute, backLabel, action = '') => `
  <div class="top-bar">
    <a class="top-bar__back" href="#${escapeText(backRoute)}">${icon('back')}${escapeText(backLabel)}</a>
    ${action}
  </div>`;

export const screenTitle = (/** @type {string} */ title) =>
  `<h1 class="screen-title" tabindex="-1">${escapeText(title)}</h1>`;

/** @param {string} title @param {string} advice @param {string} [iconName] */
export const emptyMessage = (title, advice, iconName = 'today') => `
  <div class="empty-message">${icon(iconName)}
    <h3>${escapeText(title)}</h3>
    <p class="summary">${escapeText(advice)}</p>
  </div>`;

/** Holds a screen's place while its news loads. */
export const loadingScreen = `
  <div class="lead-story" role="status" aria-label="Loading">
    <div class="wide-picture"></div>
    <div class="loading-line"></div>
    <div class="loading-line"></div>
  </div>`;

/** @param {{href: string, title: string, note: string, detail: string}[]} rows */
export const rowList = (rows) => `
  <ul class="section-list">
    ${rows
      .map(
        ({ href, title, note, detail }) => `<li><a href="${escapeText(href)}">
          <span><b>${escapeText(title)}</b><small>${escapeText(note)}</small></span>
          <p>${escapeText(detail)}</p></a></li>`,
      )
      .join('')}
  </ul>`;

export const countStories = (/** @type {number} */ count) =>
  `${count} ${count === 1 ? 'story' : 'stories'}`;
