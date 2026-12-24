/*
 * The opening screen: the logo, while the news gets ready behind it. The first
 * screen is then complete when it appears, instead of changing under the reader.
 */

import { pause } from './text.js';

const shortestTime = 600; // Any less and the logo would only flicker.
const longestWait = 900; // The most to wait for the extras, once there is news to show.
const leavingTime = 300;

/** @param {Promise<unknown>} extras what is nice to have ready, but not worth a long wait */
export async function finishOpening(extras) {
  const opening = document.getElementById('opening');
  if (!opening) return;
  await Promise.race([extras, pause(longestWait)]);
  await pause(shortestTime - performance.now());
  opening.classList.add('opening--leaving');
  await pause(leavingTime);
  opening.remove();
}

/** The first picture on a screen, ready to show. @param {Element} screen */
export const firstPicture = (screen) =>
  screen
    .querySelector('img')
    ?.decode()
    .catch(() => {});
