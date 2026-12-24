/* Starts the app, draws the screen for the current address, and handles taps. */

import { icon } from './design/icons.js';
import { loadEdition, loadNewest } from './editions.js';
import { LockedError } from './lock.js';
import { moveTo, movementBetween, scrollBehavior } from './movement.js';
import { emptyMessage, loadingScreen } from './parts.js';
import { labelFor, readRoute } from './routes.js';
import { findSaved, isSaved, listSaved, loadSavedStories, toggleSaved } from './saved-stories.js';
import { olderDay, pastEditionScreen, todayScreen } from './screens/edition.js';
import { archiveScreen, savedScreen, sectionScreen, sectionsScreen } from './screens/lists.js';
import { passcodeScreen, submitPasscode, togglePasscodeVisibility } from './screens/passcode.js';
import { storyScreen } from './screens/story.js';
import { today, weekday } from './text.js';

/** @typedef {import('./types').ScreenContext} ScreenContext */

const screenElement = /** @type {HTMLElement} */ (document.getElementById('screen'));
const tabsElement = /** @type {HTMLElement} */ (document.getElementById('tabs'));

// The second morning run finishes by now, so an older edition is truly late.
const editionIsLateAfterHour = 11;
const checkAgainAfterMinutes = 10;

/** @type {ScreenContext | null} */
let context = null;
let lastCheckedAt = 0;

// Where each screen and its swipe rows were, so going back returns to the same spot.
/** @type {Map<string, {top: number, rows: number[]}>} */
const scrollPositions = new Map();
let currentRoute = ''; // the screen asked for
let shownRoute = ''; // the screen on display, which can be a moment behind
// iPhones animate a swipe back by themselves, so the app must not do it twice.
let phoneAlreadyMoved = false;

// The last list visited. A story's back link and "next story" follow it.
let listRoute = 'today';

/* Loading news */

async function loadNews() {
  const { archive, edition } = await loadNewest();
  context = { archive, edition, notice: noticeFor(edition.date) };
  lastCheckedAt = Date.now();
}

/** Shows what this phone already has, so the app opens without waiting. */
async function loadSavedNews() {
  try {
    context = { ...(await loadNewest(true)), notice: '' };
  } catch {
    // The first visit has no copy, and a locked phone has no key.
  }
}

/** @param {string} editionDate */
function noticeFor(editionDate) {
  if (!navigator.onLine) return 'You’re offline. Showing your saved copy.';
  const isLate = editionDate < today() && new Date().getHours() >= editionIsLateAfterHour;
  return isLate ? `Today’s edition is running late. This is ${weekday(editionDate)}’s.` : '';
}

/** Looks for newer news, and redraws only if there is some. */
async function refreshNews() {
  const previous = context;
  try {
    await loadNews();
  } catch (problem) {
    if (!(problem instanceof LockedError)) return; // Keep showing what we have.
    context = null; // The passcode has changed, so ask for the new one.
  }
  // Redrawing a story would interrupt reading, so only lists are refreshed.
  if (currentRoute.startsWith('story-')) return;
  if (JSON.stringify(context) === JSON.stringify(previous)) return;
  if (context?.edition.date !== previous?.edition.date) screenElement.scrollTop = 0;
  await showCurrentRoute();
}

function refreshWhenReopened() {
  const minutesSinceCheck = (Date.now() - lastCheckedAt) / 60_000;
  if (document.visibilityState !== 'visible' || minutesSinceCheck < checkAgainAfterMinutes) return;
  refreshNews();
}

/** Loads the day before the one on screen, so its arrow answers at once. */
function prepareOlderDay() {
  const { kind, date } = readRoute(shownRoute);
  if (!context || !['today', 'edition'].includes(kind)) return;
  const older = olderDay(date || context.edition.date, context.archive);
  if (older) loadEdition(older).catch(() => {}); // Tapping the arrow will try again.
}

/* Moving between screens */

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
  if (kind === 'edition') {
    return pastEditionScreen(await loadEdition(date), context.archive);
  }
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

function drawTabs() {
  const kind = readRoute(listRoute).kind;
  const activeTab = { section: 'sections', archive: 'today', edition: 'today' }[kind] ?? kind;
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
  const movement = phoneAlreadyMoved ? 'none' : movementBetween(shownRoute, route);
  phoneAlreadyMoved = false;
  currentRoute = route;
  if (!route.startsWith('story-')) listRoute = route;
  drawTabs();

  let markup = '';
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
  // Redrawing the same screen, such as when news arrives, isn't going anywhere.
  await moveTo(route === shownRoute ? 'none' : movement, () => showScreen(route, markup));
  prepareOlderDay();
}

/** @param {string} route @param {string} markup */
function showScreen(route, markup) {
  if (currentRoute !== route) return;
  const isFirstScreen = shownRoute === '';
  if (!isFirstScreen) rememberPosition(shownRoute);
  shownRoute = route;

  screenElement.innerHTML = markup;
  restorePosition(route);
  revealCurrentSection();
  // Tells VoiceOver that a new screen has opened.
  const heading = /** @type {HTMLElement | null} */ (
    screenElement.querySelector('[tabindex="-1"]')
  );
  if (!isFirstScreen) heading?.focus({ preventScroll: true });
}

const swipeRows = () => [...screenElement.querySelectorAll('.swipe-row')];

/** @param {string} route */
function rememberPosition(route) {
  const rows = swipeRows().map((row) => row.scrollLeft);
  scrollPositions.set(route, { top: screenElement.scrollTop, rows });
}

/** Stories always open at the top. @param {string} route */
function restorePosition(route) {
  const position = route.startsWith('story-') ? undefined : scrollPositions.get(route);
  screenElement.scrollTop = position?.top ?? 0;
  swipeRows().forEach((row, index) => (row.scrollLeft = position?.rows[index] ?? 0));
}

/** Scrolls the section strip sideways so the current section is in view. */
function revealCurrentSection() {
  const strip = screenElement.querySelector('.section-strip');
  const current = /** @type {HTMLElement | null} */ (strip?.querySelector('[aria-current]'));
  if (strip && current) strip.scrollLeft = current.offsetLeft - strip.clientWidth / 3;
}

/* Taps */

screenElement.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (await submitPasscode(/** @type {HTMLFormElement} */ (event.target))) {
    shownRoute = '';
    await showCurrentRoute();
  }
});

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
  button.toggleAttribute('data-just-saved', isSaved(id));
});

// Tapping the tab you're already on returns to the top, as iPhone apps do.
tabsElement.addEventListener('click', (event) => {
  const link = /** @type {Element} */ (event.target).closest('a');
  if (link?.getAttribute('href') === `#${currentRoute}`) {
    screenElement.scrollTo({ top: 0, behavior: scrollBehavior() });
  }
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

// This arrives just before "hashchange", and says whether the phone has shown a movement.
window.addEventListener('popstate', (event) => {
  phoneAlreadyMoved = event.hasUAVisualTransition;
});
window.addEventListener('hashchange', showCurrentRoute);
// iPhones show pressed styles only when a page listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });
document.addEventListener('visibilitychange', refreshWhenReopened);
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
await loadSavedNews();
const openedFromCopy = context !== null;
await showCurrentRoute();
if (openedFromCopy) await refreshNews();
