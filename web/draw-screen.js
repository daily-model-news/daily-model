/* Chooses the screen for an address, loads what it needs and returns its markup. */

import { loadEdition } from './editions.js';
import { listFollowedStories, openFeed } from './following-feed.js';
import { loadGlossary } from './glossary.js';
import { loadLaunches, loadModels, mixNews } from './models.js';
import { markRead } from './read-stories.js';
import { labelFor, readRoute } from './routes.js';
import { findSaved, listSaved } from './saved-stories.js';
import { pastEditionScreen, todayScreen } from './screens/edition.js';
import { chooseScreen, followingScreen } from './screens/following.js';
import { archiveScreen, savedScreen, sectionScreen } from './screens/lists.js';
import { modelsScreen, showsNews } from './screens/models.js';
import { storyScreen } from './screens/story.js';
import { listSectionStories, openSection } from './section-stories.js';

/** @typedef {import('./types').ScreenContext} ScreenContext */
/** @typedef {import('./types').DatedStory} DatedStory */

/**
 * @param {string} route
 * @param {string} listRoute the last list visited, which a story leads back to
 * @param {() => Promise<ScreenContext>} getContext loads the news, for screens that need it
 */
export async function drawScreen(route, listRoute, getContext) {
  const { kind, date, id } = readRoute(route);
  if (kind === 'story') return drawStory(date, id, listRoute);
  // These need nothing from the network.
  if (kind === 'saved') return savedScreen();
  if (kind === 'choose') return chooseScreen();
  if (kind === 'models') return drawModels(id, getContext);

  const context = await getContext();
  if (kind === 'following') return followingScreen(route, await openFeed(context.archive, id));
  if (kind === 'section') return sectionScreen(context, id, await openSection(context, id));
  if (kind === 'archive') return archiveScreen(context);
  if (kind === 'edition') return pastEditionScreen(await loadEdition(date), context.archive);
  return todayScreen(context);
}

/** @param {string} id @param {() => Promise<ScreenContext>} getContext */
async function drawModels(id, getContext) {
  const report = await loadModels();
  const launches = showsNews(id) ? await loadLaunches((await getContext()).archive) : [];
  // Remembered in the order shown, so "next story" can follow the list.
  listedLaunches = mixNews(report, launches).flatMap(({ launch }) => launch ?? []);
  return modelsScreen(id, report, launches);
}

/** @type {DatedStory[]} */
let listedLaunches = [];

/** @param {string} date @param {string} id @param {string} listRoute */
async function drawStory(date, id, listRoute) {
  const back = { route: listRoute, label: labelFor(listRoute) };
  const [list, glossary] = await Promise.all([storiesOn(listRoute, date), loadGlossary()]);
  const index = list.findIndex(({ story }) => story.id === id);
  // A story can be opened from its address alone, without its list.
  const story =
    list[index]?.story ??
    findSaved(id)?.story ??
    (await loadEdition(date)).stories.find((item) => item.id === id);
  if (!story) throw new Error('That story is not in the edition');
  markRead(id);
  return storyScreen(story, date, index >= 0 ? list[index + 1] : undefined, back, glossary);
}

/** The stories on a list in reading order, so "next story" stays on it. @param {string} listRoute @param {string} date @returns {Promise<DatedStory[]>} */
async function storiesOn(listRoute, date) {
  const { kind, id } = readRoute(listRoute);
  if (kind === 'saved') return listSaved();
  if (kind === 'following') return listFollowedStories();
  if (kind === 'models') return listedLaunches;
  if (kind === 'section') return listSectionStories(id);
  const { stories } = await loadEdition(date);
  return stories.map((story) => ({ story, date }));
}
