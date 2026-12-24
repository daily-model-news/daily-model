/* The design system's components as markup. Styles are in design/components.css. */

import { icon } from './design/icons.js';
import { isSaved } from './saved-stories.js';
import { escapeText, safeUrl } from './text.js';

/** @typedef {import('./types').Story} Story */

export const sections = [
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

/** @param {Story} story */
const sectionLabel = (story) => `<p class="story-label">${sectionName(story.section)}</p>`;

/** @param {Story} story @param {string} className @param {'eager' | 'lazy'} [loading] */
export const pictureOf = (story, className, loading = 'lazy') =>
  story.picture
    ? `<img class="${className}" src="${safeUrl(story.picture.url)}" alt="" loading="${loading}"
        width="${Number(story.picture.width)}" height="${Number(story.picture.height)}" referrerpolicy="no-referrer">`
    : '';

/** @param {Story} story @param {string} date */
const headlineLink = (story, date) =>
  `<a href="${storyRoute(story, date)}">${escapeText(story.headline)}</a>`;

/** The day's main story, and the only one in a list with a subtitle. @param {Story} story @param {string} date */
export const leadStory = (story, date) => `
  <article class="lead-story">
    ${pictureOf(story, 'wide-picture', 'eager')}
    ${sectionLabel(story)}
    <h2 class="lead-story__headline">${headlineLink(story, date)}</h2>
    ${story.teaser ? `<p class="summary summary--short">${escapeText(story.teaser)}</p>` : ''}
    ${sourceLine(story, date)}
  </article>`;

/** A big story: a picture across the page, and a headline. @param {Story} story @param {string} date @param {boolean} [showSection] */
export const wideStory = (story, date, showSection = true) => `
  <article class="story-row">
    ${pictureOf(story, 'wide-picture')}
    ${showSection ? sectionLabel(story) : ''}
    <h3 class="story-row__headline story-row__headline--large">${headlineLink(story, date)}</h3>
    ${sourceLine(story, date)}
  </article>`;

/**
 * A smaller story: a headline, with its picture on the right.
 * @param {Story} story
 * @param {string} date
 * @param {{showSection?: boolean, note?: string}} [options]
 */
export const storyRow = (story, date, { showSection = true, note = '' } = {}) => `
  <article class="story-row">
    <div class="story-row__body">
      <div class="story-row__words">
        ${showSection ? sectionLabel(story) : ''}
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
          <article class="story-card">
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

/** @param {string} currentRoute @param {string[]} filledSections */
export const sectionStrip = (currentRoute, filledSections) => `
  <nav class="section-strip" aria-label="Sections">
    ${[{ id: 'today', name: 'Top stories' }, ...sections]
      .filter(({ id }) => id === 'today' || filledSections.includes(id))
      .map(({ id, name }) => {
        const route = id === 'today' ? 'today' : `section-${id}`;
        const current = route === currentRoute ? 'aria-current="page"' : '';
        return `<a class="section-strip__link" href="#${route}" ${current}>${name}</a>`;
      })
      .join('')}
  </nav>`;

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
