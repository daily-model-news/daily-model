/* Starts the app, shows the screen for the current address, and handles taps. */

import { icon } from './design/icons.js';
import { drawScreen } from './draw-screen.js';
import { loadEdition, loadNewest } from './editions.js';
import { openOlder } from './following-feed.js';
import {
  addKeyword,
  isFollowed,
  listInterests,
  loadInterests,
  toggleInterest,
} from './interests.js';
import { LockedError } from './lock.js';
import { moveTo, movementBetween, scrollBehavior } from './movement.js';
import { emptyMessage, loadingScreen } from './parts.js';
import { readRoute } from './routes.js';
import { findSaved, isSaved, loadSavedStories, toggleSaved } from './saved-stories.js';
import { olderDay } from './screens/edition.js';
import { followedStories, olderStories, submitKeyword } from './screens/following.js';
import { passcodeScreen, submitPasscode, togglePasscodeVisibility } from './screens/passcode.js';
import { today, weekday } from './text.js';

/** @typedef {import('./types').ScreenContext} ScreenContext */

const screenElement = /** @type {HTMLElement} */ (document.getElementById('screen'));
const tabsElement = /** @type {HTMLElement} */ (document.getElementById('tabs'));

// The second morning run finishes by now, so an older edition is truly late.
const editionIsLateAfterHour = 11;
const checkAgainAfterMinutes = 10;
const showLoadingAfter = 300; // milliseconds

/** @type {ScreenContext | null} */
let context = null;
let lastCheckedAt = 0;

// Where each screen and its swipe rows were, so going back returns to the same spot.
/** @type {Map<string, {top: number, rows: number[]}>} */
const scrollPositions = new Map();
let currentRoute = ''; // the screen asked for
let shownRoute = ''; // the screen on display, which can be a moment behind
let isShowingLoading = false;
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

async function getContext() {
  if (!context) await loadNews();
  if (!context) throw new Error('The news did not load');
  return context;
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

function drawTabs() {
  const kind = readRoute(listRoute).kind;
  const isOwnTab = ['following', 'saved'].includes(kind);
  const activeTab = kind === 'choose' ? 'following' : isOwnTab ? kind : 'today';
  tabsElement.innerHTML = [
    ['today', 'Today'],
    ['following', 'Following'],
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

  // A screen that takes a while shows that it is on its way.
  let isDrawn = false;
  const slowly = setTimeout(() => {
    if (currentRoute !== route || shownRoute === '' || shownRoute === route) return;
    moveTo(movement, () => {
      if (!isDrawn) showScreen(route, loadingScreen, true);
    });
  }, showLoadingAfter);

  let markup = '';
  try {
    markup = await drawScreen(route, listRoute, getContext);
  } catch (problem) {
    if (!(problem instanceof LockedError)) console.error(problem);
    markup =
      problem instanceof LockedError
        ? passcodeScreen()
        : emptyMessage('This page couldn’t load', 'Check your connection, then try again.');
  }
  isDrawn = true;
  clearTimeout(slowly);
  // Another tap may have moved on while this screen was loading.
  if (currentRoute !== route) return;
  // Redrawing the same screen, such as when news arrives, isn't going anywhere.
  await moveTo(route === shownRoute ? 'none' : movement, () => showScreen(route, markup));
  prepareOlderDay();
}

/** @param {string} route @param {string} markup @param {boolean} [isLoading] */
function showScreen(route, markup, isLoading = false) {
  if (currentRoute !== route) return;
  const isFirstScreen = shownRoute === '';
  if (!isFirstScreen && !isShowingLoading) rememberPosition(shownRoute);
  shownRoute = route;
  isShowingLoading = isLoading;

  screenElement.innerHTML = markup;
  restorePosition(route);
  revealCurrentSection();
  watchForOlderStories();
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

/* Following: older stories load as the reader nears the end of the list */

const footWatcher = new IntersectionObserver(
  (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) showOlderStories();
  },
  { root: screenElement, rootMargin: '0px 0px 800px 0px' },
);

function watchForOlderStories() {
  footWatcher.disconnect();
  const foot = screenElement.querySelector('[data-older="auto"]');
  if (foot) footWatcher.observe(foot);
}

async function showOlderStories() {
  footWatcher.disconnect(); // one week at a time
  const foot = screenElement.querySelector('[data-older]');
  if (!foot || !context) return;
  const route = shownRoute;
  const { id } = readRoute(route);
  const { found, olderThan } = await openOlder(context.archive, id);
  if (!foot.isConnected) return; // The reader has moved on.
  const showsInterest = route === 'following' && listInterests().length > 1;
  foot.outerHTML =
    followedStories(found, showsInterest) + olderStories(found.length > 0, olderThan);
  watchForOlderStories();
}

/* Taps */

screenElement.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = /** @type {HTMLFormElement} */ (event.target);
  if (form.matches('.keyword-form')) {
    if (!(await submitKeyword(form, addKeyword))) return;
    await showCurrentRoute();
    screenElement.querySelector('input')?.focus({ preventScroll: true }); // ready for another
  } else if (await submitPasscode(form)) {
    shownRoute = '';
    await showCurrentRoute();
  }
});

screenElement.addEventListener('click', async (event) => {
  const target = /** @type {Element} */ (event.target);
  const showButton = /** @type {HTMLElement | null} */ (target.closest('[data-show-passcode]'));
  if (showButton) return togglePasscodeVisibility(showButton);
  if (target.closest('[data-look-further]')) return showOlderStories();
  const followButton = /** @type {HTMLElement | null} */ (target.closest('[data-follow]'));
  if (followButton) return followOrStop(followButton);
  const saveButton = /** @type {HTMLElement | null} */ (target.closest('[data-save]'));
  if (saveButton) return saveOrRemove(saveButton);
});

/** @param {HTMLElement} button */
async function followOrStop(button) {
  const { follow: id = '', name = '' } = button.dataset;
  await toggleInterest(id, name).catch(console.error);
  // A stopped keyword stays listed until you leave, so a mistaken tap can be undone.
  button.setAttribute('aria-pressed', String(isFollowed(id)));
}

/** @param {HTMLElement} button */
async function saveOrRemove(button) {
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
}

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
await loadInterests().catch(console.error);
await loadSavedNews();
const openedFromCopy = context !== null;
await showCurrentRoute();
if (openedFromCopy) await refreshNews();
