/*
 * Fills the design reference page. Each sample is written once here, then
 * drawn twice so light and dark can be compared.
 */

import {
  emptyMessage,
  groupHeading,
  leadStory,
  loadingScreen,
  rowList,
  screenTitle,
  storyRow,
  swipeRow,
  topBar,
  wideStory,
} from '../parts.js';
import { todayScreen } from '../screens/edition.js';
import { passcodeScreen } from '../screens/passcode.js';
import { storyScreen } from '../screens/story.js';
import { icon } from './icons.js';

// Placeholder artwork: sound waves. The app itself shows only pictures from the web.
const waves = [18, 34, 58, 92, 70, 118, 146, 104, 132, 84, 110, 62, 88, 46, 66, 30, 16];
const bars = waves.map(
  (height, index) =>
    `<rect x="${26 + index * 16}" y="${90 - height / 2}" width="8" height="${height}" fill="#8db8f0"/>`,
);
const artwork = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#1f4e8c"/>${bars.join('')}</svg>`,
)}`;

const date = '2026-12-24';
const sampleStory = (id, section, headline, source, hasPicture = true) => ({
  id,
  section,
  headline,
  summary: 'A sample summary, which only the story’s own page shows in full.',
  teaser: 'Paid users can describe a sound in words and get new audio back.',
  summary_source: 'TLDR AI',
  article: ['A sample paragraph of the full article. '.repeat(90)],
  article_source: source,
  links: [{ name: source, url: 'https://example.com', status: 'working' }],
  picture: hasPicture
    ? { url: 'https://example.com', width: 1600, height: 900, credit: source }
    : null,
});
const sound = sampleStory('a', 'launches', 'ChatGPT learns to make sound', 'OpenAI');
const rubin = sampleStory('b', 'business', 'What Nvidia’s Rubin chips mean for AI', 'Epoch AI');
const rules = sampleStory('c', 'research', 'A model that broke the rules', 'Thinking Machines');
const maths = sampleStory('d', 'research', 'The year mathematics changed', 'Quanta Magazine');
const quote = sampleStory('e', 'more', 'A quote worth keeping', 'Simon Willison', false);
const long = sampleStory(
  'f',
  'business',
  'Cohere and Aleph Alpha complete business combination, creating a global sovereign AI powerhouse',
  'Cohere',
  false,
);
const stories = [
  sound,
  rubin,
  rules,
  maths,
  ...['g', 'h', 'i', 'j', 'k', 'l'].map((id) => ({ ...maths, id })),
  quote,
];
const showArtwork = (markup) => markup.replaceAll('src="https://example.com"', `src="${artwork}"`);

const bottomTabs = `
  <nav class="bottom-tabs" aria-label="Main">
    <a class="bottom-tabs__link" href="#components" aria-current="page">${icon('today')}Today</a>
    <a class="bottom-tabs__link" href="#components">${icon('sections')}Sections</a>
    <a class="bottom-tabs__link" href="#components">${icon('saved')}Saved</a>
  </nav>`;

const colors = [
  ['Page', 'page', 'text', '#FFFFFF', '#121212'],
  ['Text', 'text', 'page', '#121212', '#EDEDED'],
  ['Accent', 'accent', 'page', '#1F4E8C', '#8DB8F0'],
  ['Secondary', 'secondary', 'page', '#5A5A5A', '#A6A6A6'],
  ['Rule', 'rule', 'text', '#DCDCDC', '#333333'],
  ['Wash', 'wash', 'text', '#F3F5F8', '#1D2126'],
];

const colorSwatches = (mode) => `
  <div class="swatches">
    ${colors
      .map(
        ([name, background, text, light, dark]) =>
          `<div class="swatch" style="background: var(--color-${background}); color: var(--color-${text})"><b>${name}</b>${mode === 'light' ? light : dark}</div>`,
      )
      .join('')}
  </div>`;

/** Draws one sample in light and again in dark inside the given container. */
function drawPair(container, sample, isPhone = false) {
  container.innerHTML = ['light', 'dark']
    .map(
      (mode) =>
        `<div class="sample ${isPhone ? 'phone' : ''}" data-mode="${mode}">${showArtwork(
          typeof sample === 'function' ? sample(mode) : sample,
        )}</div>`,
    )
    .join('');
}

/** Adds a named component, a note on its use, and its light and dark samples. */
function addComponent(sectionId, name, note, sample) {
  const block = document.createElement('div');
  block.innerHTML = `<h3 class="component-name">${name}</h3><p>${note}</p><div class="pair"></div>`;
  drawPair(block.querySelector('.pair'), sample);
  document.getElementById(sectionId).append(block);
}

drawPair(
  document.querySelector('[data-sample="today-screen"]'),
  `<div class="phone__screen" tabindex="0" aria-label="Today screen sample">${todayScreen({ edition: { date, stories, lead_id: 'a' }, archive: [], notice: '' })}</div>${bottomTabs}`,
  true,
);
drawPair(document.querySelector('[data-sample="colors"]'), colorSwatches);

document.getElementById('type-scale').innerHTML = [
  ['lead', 'reading', 650, 1.12, 'Lead headline, 30', 'ChatGPT learns to make sound'],
  ['large', 'reading', 600, 1.15, 'Large headline, 25', 'A model that broke the rules'],
  [
    'headline',
    'reading',
    600,
    1.2,
    'Headline, 21',
    'What Nvidia’s Rubin chips mean for the AI buildout',
  ],
  [
    'brief',
    'reading',
    400,
    1.55,
    'Brief, 18',
    'New training methods cut similar rule-breaking from 55% to 5% in one test.',
  ],
  [
    'summary',
    'reading',
    400,
    1.45,
    'Summary, 16',
    'Paid users can describe a sound in words and get new audio back.',
  ],
  ['label', 'interface', 500, 1.5, 'Label, 13', 'Thursday, December 24'],
]
  .map(
    ([size, family, weight, lineHeight, name, text]) =>
      `<div class="type-row"><small>${name}</small><div style="font: ${weight} var(--text-${size}) / ${lineHeight} var(--font-${family})">${text}</div></div>`,
  )
  .join('');

document.getElementById('spacing-scale').innerHTML = [4, 8, 12, 16, 24, 32, 48]
  .map(
    (step) => `<div class="space-row"><span>${step}</span><i style="width: ${step}px"></i></div>`,
  )
  .join('');

addComponent(
  'components',
  'Lead story',
  'The day’s main story, and the only one in a list with a subtitle.',
  leadStory(sound, date),
);
addComponent(
  'components',
  'Wide story',
  'A big story: a picture across the page and a headline.',
  wideStory(rubin, date),
);
addComponent(
  'components',
  'Story row',
  'A smaller story, with its picture on the right.',
  storyRow(rules, date) + storyRow(maths, date),
);
addComponent(
  'components',
  'Group heading and swipe row',
  'Three or more stories from one section, side by side. The next card always shows a little.',
  groupHeading('Research', 'components') + swipeRow([rules, maths, { ...maths, id: 'm' }], date),
);
addComponent(
  'components',
  'Story page',
  'Back names where it leads. Next story lets you keep reading.',
  storyScreen({ ...sound, article: [] }, date, rubin, { route: 'components', label: 'Today' }),
);
addComponent(
  'components',
  'Screen title and row list',
  'One row for each section or past edition.',
  screenTitle('Sections') +
    rowList([
      { href: '#components', title: 'Launches', note: '3 stories', detail: sound.headline },
      { href: '#components', title: 'Research', note: '6 stories', detail: rules.headline },
    ]),
);
addComponent('components', 'Top bar', 'Replaces the masthead.', topBar('components', 'Today'));
addComponent('components', 'Bottom tabs', 'Always within reach of a thumb.', bottomTabs);
addComponent(
  'components',
  'Passcode form',
  'Shown once on a new phone. Any problem is explained under the field.',
  passcodeScreen(),
);

addComponent(
  'states',
  'Late edition or offline',
  'A quiet bar above the masthead. The last edition stays readable.',
  '<p class="notice-bar">Today’s edition is running late. This is Wednesday’s.</p>',
);
addComponent(
  'states',
  'No picture',
  'The row closes up with no gap or grey box. Long headlines stop after three lines.',
  groupHeading('In brief') + storyRow(quote, date) + storyRow(long, date),
);
addComponent(
  'states',
  'Nothing saved yet',
  'Says what to do next.',
  emptyMessage('Nothing saved yet', 'Tap the bookmark on any story to keep it here.', 'saved'),
);
addComponent(
  'states',
  'Loading',
  'Still shapes where the picture and text will be.',
  loadingScreen,
);

// Let save buttons and tabs respond, so the samples feel like the real thing.
document.addEventListener('click', (event) => {
  const saveButton = event.target.closest('.save-button');
  if (saveButton) {
    const isSaved = saveButton.getAttribute('aria-pressed') === 'true';
    saveButton.setAttribute('aria-pressed', String(!isSaved));
  }

  const sampleLink = event.target.closest('.sample a');
  if (sampleLink) event.preventDefault();

  const tab = event.target.closest('.section-strip__link, .bottom-tabs__link');
  if (tab) {
    tab.parentElement.querySelector('[aria-current]')?.removeAttribute('aria-current');
    tab.setAttribute('aria-current', 'true');
  }
});
