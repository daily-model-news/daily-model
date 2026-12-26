/*
 * Moves between screens, so each tap feels like going somewhere:
 *
 *   forward   deeper in, such as opening a story: the new screen slides in from the right
 *   back      out again: the screen slides away to the right
 *   next, previous   sideways between tabs, sections or days: a short glide that way
 *   appear    a screen with no place of its own: a soft fade
 *   settle    the same screen with its news filled in: only what changed is noticeable
 *
 * The movements themselves are in design/movement.css. Phones that can't animate
 * between screens, or that have Reduce Motion on, simply show the new one.
 */

import { listInterests } from './interests.js';
import { sections } from './parts.js';
import { readRoute } from './routes.js';

const depths = { archive: 1, choose: 1, edition: 2, story: 3 };
const tabs = ['today', 'following', 'models', 'saved'];
const modelViews = [
  'coding',
  'reasoning',
  'work',
  'design',
  'cost',
  'time',
  'new',
  'releases',
  'features',
];

/** @param {string} route */
const depthOf = (route) => depths[/** @type {keyof typeof depths} */ (readRoute(route).kind)] ?? 0;

/** Days sit side by side, with Today as the newest. @param {string} route */
function dayOf(route) {
  const { kind, date } = readRoute(route);
  return kind === 'today' ? 'today' : date && kind === 'edition' ? date : '';
}

/** Where a screen sits from left to right, among others just as deep. @param {string} route */
function placeOf(route) {
  const { kind, id } = readRoute(route);
  // Sections follow Top stories in their strip, and come before the next tab.
  if (kind === 'section') return (sections.findIndex((item) => item.id === id) + 1) / 10;
  if (kind === 'following' && id) {
    const place = listInterests().findIndex((item) => encodeURIComponent(item.id) === id);
    return tabs.indexOf(kind) + (place + 1) / 100;
  }
  if (kind === 'models') return tabs.indexOf(kind) + (modelViews.indexOf(id) + 1) / 100;
  return tabs.indexOf(kind);
}

/** @param {string} from @param {string} to */
export function movementBetween(from, to) {
  if (!from) return 'appear';
  const [fromDay, toDay] = [dayOf(from), dayOf(to)];
  if (fromDay && toDay) return toDay > fromDay ? 'next' : 'previous';
  const deeper = depthOf(to) - depthOf(from);
  if (deeper) return deeper > 0 ? 'forward' : 'back';
  if (readRoute(to).kind === 'story') return 'forward'; // "Next story"
  return placeOf(to) > placeOf(from) ? 'next' : 'previous';
}

const prefersLessMovement = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** "smooth", unless the reader prefers less movement. @returns {ScrollBehavior} */
export const scrollBehavior = () => (prefersLessMovement() ? 'auto' : 'smooth');

// Changing the page during a movement makes it stutter, so other work waits for this.
let movementEnd = Promise.resolve();
export const whenStill = () => movementEnd;

/** The logo covers the first screen, so nothing needs to move behind it. */
const isOpening = () => document.getElementById('opening') !== null;

/**
 * Swaps the screen, with movement where the phone allows it.
 * @param {string} movement
 * @param {() => void} swap
 */
export async function moveTo(movement, swap) {
  const isStill = movement === 'none' || prefersLessMovement() || isOpening();
  if (isStill || !document.startViewTransition) {
    swap();
    return;
  }
  document.documentElement.dataset.movement = movement;
  const transition = document.startViewTransition(swap);
  // A quick second tap cuts the first movement short, which is fine.
  transition.ready.catch(() => {});
  movementEnd = transition.finished.then(
    () => {},
    () => {},
  );
  await transition.updateCallbackDone;
}
