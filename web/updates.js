/*
 * Keeps an open app up to date. iPhones leave a home-screen app open in the background for
 * days, so opening it again doesn't reload anything by itself.
 *
 * The app looks for newer news and a newer version of itself when the reader returns, when the
 * connection comes back, every few minutes while it's open, and as soon as a new day begins.
 */

import { today, weekday } from './text.js';

const checkEveryMinutes = 5;
const lookAtTheClockEvery = 30_000; // milliseconds

// The morning runs have finished by now, so an older edition is truly late.
const editionIsLateAfterHour = 11;

/** @param {Date | null} lastChecked @param {Date} now */
export function isTimeToCheck(lastChecked, now) {
  if (!lastChecked || today(lastChecked) !== today(now)) return true;
  return now.getTime() - lastChecked.getTime() >= checkEveryMinutes * 60_000;
}

/** Says why the edition on screen isn't today's. @param {string} editionDate @param {Date} now */
export function noticeFor(editionDate, now) {
  if (!navigator.onLine) return 'You’re offline. Showing your saved copy.';
  if (editionDate >= today(now)) return '';
  const isLate = now.getHours() >= editionIsLateAfterHour;
  const problem = isLate ? 'Today’s edition is running late.' : 'Today’s edition isn’t ready yet.';
  return `${problem} This is ${weekday(editionDate)}’s.`;
}

/**
 * @param {object} app
 * @param {() => Promise<void>} app.checkNews
 * @param {() => boolean} app.isReading true when reloading would lose the reader's place
 * @param {() => void} app.firstVisitReady the phone can now keep copies for offline use
 */
export function keepUpToDate({ checkNews, isReading, firstVisitReady }) {
  /** @type {Date | null} */
  let lastChecked = new Date(); // Opening the app has just checked.
  let newVersionIsReady = false;
  const worker = navigator.serviceWorker;
  let hasWorker = Boolean(worker?.controller);

  function useNewVersion() {
    if (newVersionIsReady && !isReading()) location.reload();
  }

  async function check() {
    if (document.visibilityState !== 'visible') return;
    useNewVersion();
    const now = new Date();
    if (!isTimeToCheck(lastChecked, now)) return;
    lastChecked = now;
    const registration = await worker?.getRegistration();
    registration?.update().catch(() => {}); // Offline. The next check tries again.
    await checkNews();
  }

  worker?.addEventListener('controllerchange', () => {
    // The first worker belongs to the version on screen. Any later one brings a new version.
    if (!hasWorker) firstVisitReady();
    else newVersionIsReady = true;
    hasWorker = true;
    useNewVersion();
  });
  worker?.register('service-worker.js').catch(console.error);

  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', () => {
    lastChecked = null;
    check();
  });
  setInterval(check, lookAtTheClockEvery);
}
