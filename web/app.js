/*
 * Starts the app and moves between screens. The address after "#" decides
 * which screen shows:
 *
 *   #today  #sections  #saved  #archive
 *   #section-research
 *   #edition-2026-12-24
 *   #story-2026-12-24-<story id>
 */

import { icon } from './design/icons.js';
import { loadArchive, loadEdition } from './editions.js';
import { LockedError, unlockWith } from './lock.js';
import { emptyMessage, loadingScreen, sectionName } from './parts.js';
import { findSaved, isSaved, listSaved, loadSavedStories, toggleSaved } from './saved-stories.js';
import { pastEditionScreen, todayScreen } from './screens/edition.js';
import { archiveScreen, savedScreen, sectionScreen, sectionsScreen } from './screens/lists.js';
import { passcodeScreen } from './screens/passcode.js';
import { storyScreen } from './screens/story.js';
import { shortDate, today, weekday } from './text.js';

/** @typedef {import('./types').ScreenContext} ScreenContext */

const screenElement = /** @type {HTMLElement} */ (document.getElementById('screen'));
const tabsElement = /** @type {HTMLElement} */ (document.getElementById('tabs'));

// The second morning run finishes by now, so an older edition is truly late.
const editionIsLateAfterHour = 11;
const checkAgainAfterMinutes = 10;

/** @type {ScreenContext | null} */
let context = null;
let lastCheckedAt = 0;

// Where each screen was scrolled to, so going back returns to the same spot.
/** @type {Map<string, number>} */
const scrollPositions = new Map();
let currentRoute = '';

// The last list visited. A story's back link and "next story" follow it.
let listRoute = 'today';

/* Loading news */

async function loadNews() {
  const archive = await loadArchive();
  const newest = archive[0];
  if (!newest) throw new Error('No editions yet');
  const edition = await loadEdition(newest.date, true);
  context = { archive, edition, notice: noticeFor(edition.date) };
  lastCheckedAt = Date.now();
}

/** @param {string} editionDate */
function noticeFor(editionDate) {
  if (!navigator.onLine) return 'You’re offline. Showing your saved copy.';
  const isLate = editionDate < today() && new Date().getHours() >= editionIsLateAfterHour;
  return isLate ? `Today’s edition is running late. This is ${weekday(editionDate)}’s.` : '';
}

/** Looks for a newer edition when the app is reopened after a while. */
async function checkForNews() {
  const minutesSinceCheck = (Date.now() - lastCheckedAt) / 60_000;
  if (document.visibilityState !== 'visible' || minutesSinceCheck < checkAgainAfterMinutes) return;
  const previousDate = context?.edition.date;
  try {
    await loadNews();
  } catch {
    return; // Keep showing what we have.
  }
  if (context?.edition.date !== previousDate) scrollPositions.delete('today');
  // Redrawing a story would interrupt reading, so only lists are refreshed.
  if (!currentRoute.startsWith('story-')) await showCurrentRoute();
}

/* Moving between screens */

/** Splits "story-2026-12-24-abc" into its kind, date and id. @param {string} route */
function readRoute(route) {
  const story = route.match(/^story-(\d{4}-\d{2}-\d{2})-(\w+)$/);
  if (story) return { kind: 'story', date: story[1] ?? '', id: story[2] ?? '' };
  const edition = route.match(/^edition-(\d{4}-\d{2}-\d{2})$/);
  if (edition) return { kind: 'edition', date: edition[1] ?? '', id: '' };
  const section = route.match(/^section-(\w+)$/);
  if (section) return { kind: 'section', date: '', id: section[1] ?? '' };
  const isKnown = ['sections', 'saved', 'archive'].includes(route);
  return { kind: isKnown ? route : 'today', date: '', id: '' };
}

/** @param {string} route @returns {Promise<string>} the screen's markup */
async function drawScreen(route) {
  const { kind, date, id } = readRoute(route);
  // Saved stories need nothing from the network.
  if (kind === 'saved') return savedScreen();
  if (kind === 'story') return drawStory(date, id);

  if (!context) await loadNews();
  if (!context) throw new Error('The news did not load');
  if (kind === 'sections') return sectionsScreen(context);
  if (kind === 'section') return sectionScreen(context, id);
  if (kind === 'archive') return archiveScreen(context);
  if (kind === 'edition') return pastEditionScreen(await loadEdition(date));
  return todayScreen(context);
}

/** @param {string} date @param {string} id */
async function drawStory(date, id) {
  const back = { route: listRoute, label: labelFor(listRoute) };
  const saved = findSaved(id);
  if (saved && listRoute === 'saved') {
    const list = listSaved();
    const next = list[list.indexOf(saved) + 1];
    // The next saved story may be from another day, so it brings its own date.
    return storyScreen(saved.story, date, next?.date === date ? next.story : undefined, back);
  }
  const edition = await loadEdition(date);
  const stories = storiesInReadingOrder(edition.stories);
  const index = stories.findIndex((story) => story.id === id);
  const story = stories[index] ?? saved?.story;
  if (!story) throw new Error('That story is not in the edition');
  return storyScreen(story, date, index >= 0 ? stories[index + 1] : undefined, back);
}

/** Inside a section, "next story" stays in that section. @param {import('./types').Story[]} stories */
function storiesInReadingOrder(stories) {
  const { kind, id } = readRoute(listRoute);
  return kind === 'section' ? stories.filter((story) => story.section === id) : stories;
}

/** @param {string} route */
function labelFor(route) {
  const { kind, date, id } = readRoute(route);
  if (kind === 'section') return sectionName(id);
  if (kind === 'edition') return shortDate(date);
  return { sections: 'Sections', saved: 'Saved', archive: 'Past editions' }[kind] ?? 'Today';
}

function drawTabs() {
  const kind = readRoute(listRoute).kind;
  const activeTab = ['section', 'archive', 'edition'].includes(kind) ? 'sections' : kind;
  tabsElement.innerHTML = [
    ['today', 'Today'],
    ['sections', 'Sections'],
    ['saved', 'Saved'],
  ]
    .map(([id = '', label]) => {
      const current = id === activeTab ? 'aria-current="page"' : '';
      return `<a class="bottom-tabs__link" href="#${id}" ${current}>${icon(id)}${label}</a>`;
    })
    .join('');
}

async function showCurrentRoute() {
  const route = location.hash.slice(1) || 'today';
  const isFirstScreen = currentRoute === '';
  const isStory = route.startsWith('story-');
  if (!isFirstScreen) scrollPositions.set(currentRoute, screenElement.scrollTop);
  currentRoute = route;
  if (!isStory) listRoute = route;
  drawTabs();

  let markup;
  try {
    markup = await drawScreen(route);
  } catch (problem) {
    if (!(problem instanceof LockedError)) console.error(problem);
    markup =
      problem instanceof LockedError
        ? passcodeScreen()
        : emptyMessage('This page couldn’t load', 'Check your connection, then try again.');
  }
  // Another tap may have moved on while this screen was loading.
  if (currentRoute !== route) return;

  screenElement.innerHTML = markup;
  screenElement.scrollTop = isStory ? 0 : (scrollPositions.get(route) ?? 0);
  revealCurrentSection();
  // Tells VoiceOver that a new screen has opened.
  const heading = /** @type {HTMLElement | null} */ (
    screenElement.querySelector('[tabindex="-1"]')
  );
  if (!isFirstScreen) heading?.focus({ preventScroll: true });
}

/** Scrolls the section strip sideways so the current section is in view. */
function revealCurrentSection() {
  const strip = screenElement.querySelector('.section-strip');
  const current = /** @type {HTMLElement | null} */ (strip?.querySelector('[aria-current]'));
  if (strip && current) strip.scrollLeft = current.offsetLeft - strip.clientWidth / 3;
}

/* The passcode */

screenElement.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = /** @type {HTMLFormElement} */ (event.target);
  const input = /** @type {HTMLInputElement} */ (form.querySelector('input'));
  const button = /** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]'));
  const message = /** @type {HTMLElement} */ (form.querySelector('[role="alert"]'));

  message.textContent = '';
  if (!input.value.trim()) {
    message.textContent = 'Enter your passcode.';
    input.focus();
    return;
  }
  button.disabled = true;
  button.textContent = 'Opening…';
  try {
    if (await unlockWith(input.value)) {
      await showCurrentRoute();
      return;
    }
    message.textContent = 'That passcode didn’t match. Check it and try again.';
    input.select();
  } catch (problem) {
    console.error(problem);
    message.textContent = 'Couldn’t reach the news. Check your connection, then try again.';
  }
  button.disabled = false;
  button.textContent = 'Open';
});

/** @param {HTMLElement} button */
function togglePasscodeVisibility(button) {
  const input = /** @type {HTMLInputElement} */ (button.parentElement?.querySelector('input'));
  const willShow = input.type === 'password';
  input.type = willShow ? 'text' : 'password';
  button.textContent = willShow ? 'Hide' : 'Show';
  input.focus();
}

/* Taps */

screenElement.addEventListener('click', async (event) => {
  const target = /** @type {Element} */ (event.target);
  const showButton = /** @type {HTMLElement | null} */ (target.closest('[data-show-passcode]'));
  if (showButton) return togglePasscodeVisibility(showButton);
  const button = /** @type {HTMLElement | null} */ (target.closest('[data-save]'));
  if (!button) return;
  const { save: id = '', date = '' } = button.dataset;
  try {
    const story =
      findSaved(id)?.story ?? (await loadEdition(date)).stories.find((item) => item.id === id);
    if (story) await toggleSaved(story, date);
  } catch (problem) {
    console.error('The story could not be saved', problem);
  }
  // The row stays on the Saved screen until you leave, so a mistaken tap can be undone.
  button.setAttribute('aria-pressed', String(isSaved(id)));
});

// Tapping the tab you're already on returns to the top, as iPhone apps do.
tabsElement.addEventListener('click', (event) => {
  const link = /** @type {Element} */ (event.target).closest('a');
  if (link?.getAttribute('href') === `#${currentRoute}`) screenElement.scrollTo({ top: 0 });
});

// A picture that won't load is removed, leaving no gap.
screenElement.addEventListener(
  'error',
  (event) => {
    if (event.target instanceof HTMLImageElement) event.target.remove();
  },
  true,
);

/* Start */

window.addEventListener('hashchange', showCurrentRoute);
document.addEventListener('visibilitychange', checkForNews);
screenElement.innerHTML = loadingScreen;
// The service worker takes over after the first visit's news has loaded. Loading it
// again lets the worker keep a copy, so the app opens offline from then on.
navigator.serviceWorker?.addEventListener('controllerchange', () => {
  loadNews().catch((problem) => {
    // Before the passcode is entered there is nothing to keep yet.
    if (!(problem instanceof LockedError)) console.error(problem);
  });
});
navigator.serviceWorker?.register('service-worker.js').catch(console.error);
await loadSavedStories().catch(console.error); // Without storage, reading still works.
await showCurrentRoute();
