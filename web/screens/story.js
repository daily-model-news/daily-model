/* One story: its background, its summary, the full article when the source shares it, and its links. */

import { icon } from '../design/icons.js';
import { chooseBackground, createMarker } from '../glossary.js';
import { pictureOf, saveButton, sectionName, storyRoute, topBar } from '../parts.js';
import { escapeText, safeUrl } from '../text.js';

/** @typedef {import('../types').Story} Story */
/** @typedef {import('../types').Definition} Definition */
/** @typedef {(text: string) => string} Marker makes harmless markup in which explained words can be tapped */

// The collector starts subheadings with this mark. See HEADING_MARK in collector/text.py.
const headingMark = '## ';

/**
 * @param {Story} story
 * @param {string} date
 * @param {import('../types').DatedStory | undefined} next
 * @param {{route: string, label: string}} back
 * @param {Definition[]} [glossary]
 */
export function storyScreen(story, date, next, back, glossary = []) {
  // One marker for the whole story, so a word is marked only the first time it appears.
  const mark = createMarker(glossary);
  return `
  ${topBar(back.route, back.label, saveButton(story, date))}
  <article class="story-page">
    <p class="story-page__section">${sectionName(story.section)}</p>
    <h1 class="lead-story__headline" tabindex="-1">${escapeText(story.headline)}</h1>
    ${pictureOf(story, 'story-page__picture', 'eager')}
    ${background(chooseBackground(story, glossary))}
    ${summary(story, mark)}
    ${fullArticle(story, mark)}
    <div class="story-page__links">
      ${story.links
        .map(
          ({ name, url }) => `
            <a class="source-link" href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">
              Read at ${escapeText(name)} ${icon('outward')}</a>`,
        )
        .join('')}
    </div>
  </article>
  ${next ? nextStory(next) : ''}`;
}

/** What to know before reading. @param {Definition[]} definitions */
const background = (definitions) =>
  definitions.length
    ? `<section class="background" aria-labelledby="background-title">
        <h2 class="background__title" id="background-title">Background</h2>
        <dl class="background__list">
          ${definitions
            .map(
              ({ name, explains }) =>
                `<div><dt>${escapeText(name)}</dt><dd>${escapeText(explains)}</dd></div>`,
            )
            .join('')}
        </dl>
      </section>`
    : '';

/** Some sources use an article's opening as its summary, which would print it twice. @param {Story} story */
const isArticleOpening = (story) =>
  story.article.join(' ').startsWith(story.summary.replace('…', '').slice(0, 80));

/** @param {Story} story @param {Marker} mark */
const summary = (story, mark) =>
  story.summary && !isArticleOpening(story)
    ? `<p class="story-page__brief">${mark(story.summary)}</p>
       <p class="story-page__credit">Summary from ${escapeText(story.summary_source)}</p>`
    : '';

/** @param {Story} story @param {Marker} mark */
function fullArticle(story, mark) {
  if (!story.article.length) return '';
  const blocks = story.article.map((block) =>
    block.startsWith(headingMark)
      ? `<h3>${escapeText(block.slice(headingMark.length))}</h3>`
      : `<p>${mark(block)}</p>`,
  );
  return `<section class="story-page__article">
    <h2>Full article from ${escapeText(story.article_source)}</h2>${blocks.join('')}</section>`;
}

/** It may be from another day, on lists that mix them. @param {import('../types').DatedStory} next */
const nextStory = ({ story, date }) => `
  <a class="next-story" href="${storyRoute(story, date)}">
    <span><small>Next story</small><b>${escapeText(story.headline)}</b></span>${icon('forward')}
  </a>`;
