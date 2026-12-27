/* Starts the app, shows the screen for the current address, and handles taps. */

import { hideDefinition, showDefinition } from './definition-panel.js';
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
import { hideMessage, showMessage } from './message.js';
import { refreshModels } from './models.js';
import { moveTo, movementBetween, scrollBehavior, whenStill } from './movement.js';
import { finishOpening, firstPicture } from './opening.js';
import { emptyMessage, loadingScreen, screenTitle, topBar } from './parts.js';
import { loadReadStories } from './read-stories.js';
import { labelFor, readRoute } from './routes.js';
import { findSaved, isSaved, loadSavedStories, toggleSaved } from './saved-stories.js';
import { olderDay } from './screens/edition.js';
import {
  followMessage,
  followedStories,
  olderStories,
  submitKeyword,
} from './screens/following.js';
import { earlierStories, olderRows } from './screens/lists.js';
import { passcodeScreen, submitPasscode, togglePasscodeVisibility } from './screens/passcode.js';
import { whenSectionIsFull } from './section-stories.js';
import { pause, weekday } from './text.js';
import { keepUpToDate, noticeFor } from './updates.js';
import { placeVoiceOver } from './voiceover.js';

/** @typedef {import('./types').ScreenContext} ScreenContext */

const screenElement = /** @type {HTMLElement} */ (document.getElementById('screen'));
const tabsElement = /** @type {HTMLElement} */ (document.getElementById('tabs'));

const startMovingWithin = 50; // milliseconds, too short to notice

/** @type {ScreenContext | null} */
let context = null;

// Where each screen and its swipe rows were, so going back returns to the same spot.
/** @type {Map<string, {top: number, rows: number[]}>} */
const scrollPositions = new Map();
let currentRoute = ''; // the screen asked for
let shownRoute = ''; // the screen on display, which can be a moment behind
let isShowingLoading = false;
let storyJustLeft = '';
// iPhones animate a swipe back by themselves, so the app must not do it twice.
let phoneAlreadyMoved = false;

// The last list visited. A story's back link and "next story" follow it.
let listRoute = 'today';

/* Loading news */

async function loadNews() {
  // The Models tab must never hold up the news, and keeps its last facts if this fails.
  refreshModels().catch(() => {});
  const { archive, edition } = await loadNewest();
  context = { archive, edition, notice: noticeFor(edition.date, new Date()) };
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

/** Looks for newer news, and redraws only if there is some. */
async function refreshNews() {
  const previous = context;
  try {
    await loadNews();
  } catch (problem) {
    if (!(problem instanceof LockedError)) return; // Keep showing what we have.
    context = null; // The passcode has changed, so ask for the new one.
  }
  await whenStill();
  // Redrawing a story would interrupt reading, so only lists are refreshed.
  if (currentRoute.startsWith('story-')) return;
  if (JSON.stringify(context) === JSON.stringify(previous)) return;
  const newDate = context?.edition.date;
  const isNewDay = newDate && previous && newDate !== previous.edition.date;
  if (isNewDay) screenElement.scrollTop = 0;
  await showCurrentRoute();
  if (isNewDay) showMessage(`${weekday(newDate)}’s edition is here.`);
}

/** True when starting again would lose the reader's place or something half typed. */
const isReading = () =>
  currentRoute.startsWith('story-') ||
  screenElement.scrollTop > 0 ||
  document.activeElement instanceof HTMLInputElement;

/** Loading the news again lets the phone keep a copy, so the app opens offline from then on. */
function keepFirstCopy() {
  loadNews().catch((problem) => {
    // Before the passcode is entered there is nothing to keep yet.
    if (!(problem instanceof LockedError)) console.error(problem);
  });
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
  const isOwnTab = ['following', 'models', 'saved'].includes(kind);
  const activeTab = kind === 'choose' ? 'following' : isOwnTab ? kind : 'today';
  tabsElement.innerHTML = [
    ['today', 'Today'],
    ['following', 'Following'],
    ['models', 'Models'],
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
  hideDefinition();
  hideMessage();
  const movement = phoneAlreadyMoved ? 'none' : movementBetween(shownRoute, route);
  phoneAlreadyMoved = false;
  currentRoute = route;
  if (!route.startsWith('story-')) listRoute = route;
  drawTabs();

  // The movement starts at once. If the news isn't ready, it moves to a placeholder.
  const drawing = drawOrExplain(route);
  const isReady = await Promise.race([drawing.then(() => true), pause(startMovingWithin)]);
  const isNewScreen = route !== shownRoute && shownRoute !== '';
  if (!isReady && isNewScreen && currentRoute === route) {
    await moveTo(movement, () => showScreen(route, placeholderFor(route), true));
  }

  const markup = await drawing;
  // The news never arrives in the middle of a movement.
  if (!isReady) await whenStill();
  // Another tap may have moved on while this screen was loading.
  if (currentRoute !== route) return;
  await moveTo(route === shownRoute ? 'settle' : movement, () => showScreen(route, markup));
  whenStill().then(prepareOlderDay);
  addEarlierStories(route);
}

/** The screen's markup, or a message when it can't be drawn. @param {string} route */
async function drawOrExplain(route) {
  try {
    return await drawScreen(route, listRoute, getContext);
  } catch (problem) {
    if (problem instanceof LockedError) return passcodeScreen();
    console.error(problem);
    const advice = 'Check your connection, then try again.';
    return screenTitle('Something went wrong') + emptyMessage('This page couldn’t load', advice);
  }
}

/** Shows the way back at once, since the reader may change their mind. @param {string} route */
function placeholderFor(route) {
  const { kind } = readRoute(route);
  if (kind === 'story') return topBar(listRoute, labelFor(listRoute)) + loadingScreen;
  if (kind === 'edition') return topBar('archive', labelFor('archive')) + loadingScreen;
  return loadingScreen;
}

/** @param {string} route @param {string} markup @param {boolean} [isLoading] */
function showScreen(route, markup, isLoading = false) {
  if (currentRoute !== route) return;
  const isFirstScreen = shownRoute === '';
  if (!isFirstScreen && !isShowingLoading) rememberPosition(shownRoute);
  if (route !== shownRoute) storyJustLeft = shownRoute.startsWith('story-') ? shownRoute : '';
  shownRoute = route;
  isShowingLoading = isLoading;

  screenElement.innerHTML = markup;
  restorePosition(route);
  revealCurrentSection();
  watchForOlderStories();
  if (!isFirstScreen) placeVoiceOver(screenElement, storyJustLeft);
}

/** Older stories in a section can arrive after today's are on display. @param {string} route */
async function addEarlierStories(route) {
  const { kind, id } = readRoute(route);
  const place = screenElement.querySelector('[data-earlier]');
  if (kind !== 'section' || !place) return;
  const stories = await whenSectionIsFull(id);
  await whenStill();
  if (!place.isConnected || !context) return; // The reader has moved on.
  const today = context.edition.date;
  const older = stories.filter(({ date }) => date !== today);
  // Rows already here stay as they are, since redrawing one would lose a tap on it.
  const shown = place.querySelectorAll('article').length;
  if (shown) place.insertAdjacentHTML('beforeend', olderRows(older.slice(shown)));
  else place.outerHTML = earlierStories(older);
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

/** Scrolls the section strip and the pills sideways so the current one is in view. */
function revealCurrentSection() {
  for (const row of screenElement.querySelectorAll('.section-strip, .pill-row')) {
    const current = /** @type {HTMLElement | null} */ (row.querySelector('[aria-current]'));
    if (current) row.scrollLeft = current.offsetLeft - row.clientWidth / 3;
  }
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
  await whenStill();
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
    const before = listInterests();
    if (!(await submitKeyword(form, addKeyword))) return;
    await showCurrentRoute();
    // What was typed may have followed a company, so its own name is used.
    const added = listInterests().find((interest) => !before.includes(interest));
    if (added) showMessage(followMessage(added.name, true));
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
  const term = /** @type {HTMLElement | null} */ (target.closest('[data-term]'));
  if (term) return showDefinition(term);
  const followButton = /** @type {HTMLElement | null} */ (target.closest('[data-follow]'));
  if (followButton) return followOrStop(followButton);
  const saveButton = /** @type {HTMLElement | null} */ (target.closest('[data-save]'));
  if (saveButton) return saveOrRemove(saveButton);
});

/** @param {HTMLElement} button */
async function followOrStop(button) {
  const { follow: id = '', name = '' } = button.dataset;
  try {
    await toggleInterest(id, name);
    showMessage(followMessage(name, isFollowed(id)));
  } catch (problem) {
    console.error(problem);
    showMessage('This phone couldn’t store that. Try again.');
  }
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

// A picture fades in the first time only, so coming back to a screen doesn't flicker.
/** @type {Set<string>} */
const seenPictures = new Set();
screenElement.addEventListener(
  'load',
  (event) => {
    if (!(event.target instanceof HTMLImageElement)) return;
    event.target.classList.toggle('just-arrived', !seenPictures.has(event.target.src));
    seenPictures.add(event.target.src);
  },
  true,
);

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
screenElement.innerHTML = loadingScreen;
keepUpToDate({ checkNews: refreshNews, isReading, firstVisitReady: keepFirstCopy });
await loadSavedStories().catch(console.error); // Without storage, reading still works.
await loadInterests().catch(console.error);
await loadReadStories().catch(console.error);
await loadSavedNews();
const openedFromCopy = context !== null;
await showCurrentRoute();
const newerNews = openedFromCopy ? refreshNews() : Promise.resolve();
await finishOpening(newerNews.then(() => firstPicture(screenElement)));
