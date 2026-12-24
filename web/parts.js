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

/** @param {Story} story @param {string} date @param {string} [note] */
const sourceLine = (story, date, note = '') => `
  <div class="source-line">
    <span>${escapeText(story.links.map((link) => link.name).join(', '))}${note}</span>
    ${saveButton(story, date)}
  </div>`;

/** @param {Story} story */
const teaser = (story) =>
  story.teaser ? `<p class="summary">${escapeText(story.teaser)}</p>` : '';

/** @param {Story} story @param {string} className */
export const pictureOf = (story, className) =>
  story.picture
    ? `<img class="${className}" src="${safeUrl(story.picture.url)}" alt=""
        width="${Number(story.picture.width)}" height="${Number(story.picture.height)}" referrerpolicy="no-referrer">`
    : '';

/** @param {Story} story @param {string} date @param {string} [note] */
export const storyRow = (story, date, note) => `
  <article class="story-row">
    <h3 class="story-row__headline">
      <a href="${storyRoute(story, date)}">${escapeText(story.headline)}</a>
    </h3>
    ${teaser(story)}
    ${sourceLine(story, date, note)}
  </article>`;

/** @param {Story} story @param {string} date */
export const leadStory = (story, date) => `
  <article class="lead-story">
    ${pictureOf(story, 'lead-story__image')}
    <h2 class="lead-story__headline">
      <a href="${storyRoute(story, date)}">${escapeText(story.headline)}</a>
    </h2>
    ${teaser(story)}
    ${sourceLine(story, date)}
  </article>`;

/** @param {Story[]} stories @param {string} date */
export const briefList = (stories, date) => `
  <h2 class="section-heading">In brief</h2>
  <ul class="brief-list">
    ${stories
      .map(
        (story) => `<li><a href="${storyRoute(story, date)}">
          <strong>${escapeText(story.headline)}.</strong> ${escapeText(story.teaser)}</a></li>`,
      )
      .join('')}
  </ul>`;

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
    <div class="lead-story__image"></div>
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
