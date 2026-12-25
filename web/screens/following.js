/* The Following tab, and the screen where companies and keywords are chosen. */

import { icon } from '../design/icons.js';
import { companies, isFollowed, keywords, listInterests } from '../interests.js';
import { emptyMessage, screenTitle, storyRow, strip, topBar, wideStory } from '../parts.js';
import { escapeText, shortDate } from '../text.js';

/** @typedef {import('../types').FollowedStory} FollowedStory */
/** @typedef {import('../types').Interest} Interest */

/** @param {Interest} interest */
const routeTo = ({ id }) => `following-${encodeURIComponent(id)}`;

const chooseLink = (/** @type {string} */ label) =>
  `<a class="text-link" href="#choose">${label}</a>`;

/**
 * @param {string} route
 * @param {{found: FollowedStory[], olderThan: string, isIncomplete: boolean}} feed
 */
export function followingScreen(route, { found, olderThan, isIncomplete }) {
  const interests = listInterests();
  if (!interests.length) {
    const advice = 'Pick companies and keywords, and every story about them gathers here.';
    return `
      ${screenTitle('Following')}
      ${emptyMessage('Follow what matters to you', advice, 'following')}
      <p class="centered">${chooseLink('Choose what to follow')}</p>`;
  }
  const links = [
    { route: 'following', name: 'All' },
    ...interests.map((interest) => ({ route: routeTo(interest), name: interest.name })),
  ];
  return `
    ${interests.length > 1 ? strip('Following', links, route) : ''}
    <div class="title-row">${screenTitle('Following')}${chooseLink('Edit')}</div>
    ${isIncomplete ? '<p class="notice-bar">Some days couldn’t load, so stories may be missing.</p>' : ''}
    ${followedStories(found, interests.length > 1 && route === 'following', true)}
    ${olderStories(found.length > 0, olderThan)}`;
}

/**
 * Newest first. The very first gets a large picture.
 * @param {FollowedStory[]} found
 * @param {boolean} showsInterest names what each story matched, when the list mixes several
 * @param {boolean} [opensList]
 */
export const followedStories = (found, showsInterest, opensList = false) =>
  found
    .map(({ story, date, interest }, index) => {
      const options = { label: showsInterest ? interest : '', note: ` · ${shortDate(date)}` };
      const isOpener = opensList && index === 0 && story.picture;
      return isOpener ? wideStory(story, date, options) : storyRow(story, date, options);
    })
    .join('');

/**
 * The foot of the list. While stories keep turning up, older ones load by themselves as this
 * comes near. After a week with none, it waits to be asked.
 * @param {boolean} foundSome
 * @param {string} olderThan
 */
export function olderStories(foundSome, olderThan) {
  if (olderThan && foundSome) return '<div data-older="auto" class="older-stories"></div>';
  if (olderThan) {
    return `
      <div data-older="ask" class="older-stories">
        <p class="summary">Searched back to ${shortDate(olderThan)}.</p>
        <button class="text-link" data-look-further>Look further back</button>
      </div>`;
  }
  return `
    <footer class="edition-end">
      <p>That’s everything so far</p>
      <small>New stories appear here as they’re published.</small>
    </footer>`;
}

export const chooseScreen = () => `
  ${topBar('following', 'Following')}
  ${screenTitle('Choose what to follow')}
  <form class="keyword-form" novalidate>
    <label for="keyword">Add a keyword</label>
    <div class="text-field">
      <input id="keyword" name="keyword" type="text" maxlength="40" autocomplete="off"
        autocapitalize="none" spellcheck="false" enterkeyhint="done"
        placeholder="Such as robots or chips" aria-describedby="keyword-message">
      <button type="submit">Add</button>
    </div>
    <p class="form-message" id="keyword-message" role="alert"></p>
  </form>
  <div class="follow-list">
    ${keywords().map(followButton).join('')}
  </div>
  <h2 class="group-heading">Companies</h2>
  <div class="follow-list">
    ${companies.map(followButton).join('')}
  </div>`;

/** @param {Interest} interest */
const followButton = ({ id, name, alsoFinds }) => `
  <button class="follow-button" data-follow="${escapeText(id)}" data-name="${escapeText(name)}"
    aria-pressed="${isFollowed(id)}">
    <span><b>${escapeText(name)}</b>${alsoFinds.length ? `<small>${escapeText(otherNames(name, alsoFinds))}</small>` : ''}</span>
    ${icon('add')}${icon('check')}
  </button>`;

/** Leaves out other spellings of the company's own name. @param {string} name @param {string[]} alsoFinds */
function otherNames(name, alsoFinds) {
  const plain = (/** @type {string} */ text) => text.toLowerCase().replace(/\s/g, '');
  return alsoFinds.filter((other) => !plain(other).startsWith(plain(name))).join(', ');
}

/** Says what following, or stopping, will do. @param {string} name @param {boolean} isNowFollowed */
export const followMessage = (name, isNowFollowed) =>
  isNowFollowed
    ? `Following ${name}. Stories that mention it will now appear in your Following tab.`
    : `You stopped following ${name}. It no longer adds stories to your Following tab.`;

/** Adds what was typed, and explains any problem under the field. @param {HTMLFormElement} form @param {(typed: string) => Promise<string>} add */
export async function submitKeyword(form, add) {
  const input = /** @type {HTMLInputElement} */ (form.querySelector('input'));
  const message = /** @type {HTMLElement} */ (form.querySelector('[role="alert"]'));
  try {
    message.textContent = await add(input.value);
  } catch (problem) {
    console.error(problem);
    message.textContent = 'This phone couldn’t store that. Try again.';
  }
  return message.textContent === '';
}
