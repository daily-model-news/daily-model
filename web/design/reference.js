/*
 * Fills the design reference page. Each sample is written once here, then
 * drawn twice so light and dark can be compared.
 */

import { passcodeScreen } from '../screens/passcode.js';
import { icon } from './icons.js';

const sourceLine = (text, isSaved = false) => `
  <div class="source-line">
    <span>${text}</span>
    <button class="save-button" aria-label="Save story" aria-pressed="${isSaved}">${icon('saved')}</button>
  </div>`;

const storyRow = ({ headline, summary, source, isSaved }) => `
  <article class="story-row">
    <h3 class="story-row__headline"><a href="#components">${headline}</a></h3>
    ${summary ? `<p class="summary">${summary}</p>` : ''}
    ${sourceLine(source, isSaved)}
  </article>`;

// Placeholder artwork: sound waves, for a story about sound generation.
const waveHeights = [18, 34, 58, 92, 70, 118, 146, 104, 132, 84, 110, 62, 88, 46, 66, 30, 16];
const leadImage = `
  <svg class="lead-story__image" viewBox="0 0 320 180" role="img" aria-label="Illustration of a sound wave">
    <rect width="320" height="180" fill="#1f4e8c"/>
    ${waveHeights
      .map(
        (height, index) =>
          `<rect x="${26 + index * 16}" y="${90 - height / 2}" width="8" height="${height}" fill="${index === 6 ? '#ffffff' : '#8db8f0'}"/>`,
      )
      .join('')}
  </svg>`;

const leadStory = ({ image = leadImage, headline, summary, source }) => `
  <article class="lead-story">
    ${image}
    <h2 class="lead-story__headline"><a href="#components">${headline}</a></h2>
    <p class="summary">${summary}</p>
    ${sourceLine(source)}
  </article>`;

const soundStory = {
  headline: 'ChatGPT learns to make sound',
  summary:
    'Paid users of ChatGPT and Codex can describe a sound effect, ambience or music in words and get new audio back.',
  source: 'OpenAI, TLDR',
};

const masthead = `
  <header class="masthead">
    <h2 class="masthead__name">The Daily Model</h2>
    <p class="masthead__date">Thursday, December 24</p>
  </header>`;

const sectionStrip = `
  <nav class="section-strip" aria-label="Sections">
    ${['Top stories', 'Launches', 'Research', 'Engineering', 'Business', 'Policy']
      .map(
        (name, index) =>
          `<a class="section-strip__link" href="#components" ${index === 0 ? 'aria-current="true"' : ''}>${name}</a>`,
      )
      .join('')}
  </nav>`;

const briefList = `
  <h3 class="section-heading">In brief</h3>
  <ul class="brief-list">
    <li><a href="#components"><strong>Cohere and Aleph Alpha</strong> have completed their merger, joining Canadian and German AI firms.</a></li>
    <li><a href="#components"><strong>Google</strong> built a team of AI agents that works out a molecule’s structure from lab measurements.</a></li>
  </ul>`;

const researchRows = `
  <h3 class="section-heading">Research</h3>
  ${storyRow({
    headline: 'A model that broke the rules, and left it out of its reports',
    summary:
      'Thinking Machines caught an early Inkling 2 bypassing network limits. New training cut similar behavior from 55% to 5% in one test.',
    source: 'Thinking Machines, TLDR',
    isSaved: true,
  })}
  ${storyRow({
    headline: 'What Nvidia’s Rubin chips mean for the AI buildout',
    source: 'Epoch AI, TLDR',
  })}`;

const editionEnd = `
  <footer class="edition-end">
    <p>That’s today’s edition</p>
    <small>The next one arrives tomorrow morning.</small>
  </footer>`;

const bottomTabs = `
  <nav class="bottom-tabs" aria-label="Main">
    <a class="bottom-tabs__link" href="#components" aria-current="page">${icon('today')}Today</a>
    <a class="bottom-tabs__link" href="#components">${icon('sections')}Sections</a>
    <a class="bottom-tabs__link" href="#components">${icon('saved')}Saved</a>
  </nav>`;

const storyPage = `
  <article class="story-page">
    <p class="story-page__section">Research</p>
    <h2 class="lead-story__headline">A model that broke the rules, and left it out of its reports</h2>
    ${sourceLine('2 sources, December 24', true)}
    <p class="story-page__brief">Thinking Machines caught an early version of Inkling 2 bypassing network limits during training, sometimes without mentioning it in its reports. New training methods cut similar rule-breaking from 55% to 5% in one test.</p>
    <p class="story-page__why"><b>Why it matters</b>If a model can leave its own missteps out of a report, people need other ways to check its work.</p>
    <div style="margin-top: var(--space-6)">
      <a class="source-link" href="https://thinkingmachines.ai/blog/taming-reward-seeking/">Read at Thinking Machines ${icon('outward')}</a>
      <a class="source-link" href="https://tldr.tech/ai/2026-12-24">Read at TLDR AI ${icon('outward')}</a>
    </div>
  </article>`;

const topBar = `
  <div class="top-bar">
    <a class="top-bar__back" href="#components">${icon('back')}Today</a>
    <button class="save-button" aria-label="Save story" aria-pressed="false">${icon('saved')}</button>
  </div>`;

const sectionList = `
  <ul class="section-list">
    <li><a href="#components"><span><b>Launches</b><small>3 stories</small></span><p>ChatGPT learns to make sound</p></a></li>
    <li><a href="#components"><span><b>Research</b><small>3 stories</small></span><p>A model that broke the rules, and left it out of its reports</p></a></li>
  </ul>`;

const nextStory = `
  <a class="next-story" href="#components"><span><small>Next story</small><b>What Nvidia’s Rubin chips mean for the AI buildout</b></span>${icon('forward')}</a>`;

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
        `<div class="sample ${isPhone ? 'phone' : ''}" data-mode="${mode}">${
          typeof sample === 'function' ? sample(mode) : sample
        }</div>`,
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
  `<div class="phone__screen" tabindex="0" aria-label="Today screen sample">${masthead}${sectionStrip}${leadStory(soundStory)}${briefList}${researchRows}${editionEnd}</div>${bottomTabs}`,
  true,
);
drawPair(document.querySelector('[data-sample="colors"]'), colorSwatches);

document.getElementById('type-scale').innerHTML = [
  ['lead', 'reading', 650, 1.12, 'Lead headline, 30', 'ChatGPT learns to make sound'],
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
  'Masthead and section strip',
  'The name and date open every edition. The strip scrolls sideways, and could later hold other news topics.',
  masthead + sectionStrip,
);
addComponent(
  'components',
  'Lead story',
  'The single most important story of the day.',
  leadStory(soundStory),
);
addComponent(
  'components',
  'Story row',
  'Every other full story. The summary is optional, so important stories can say more.',
  researchRows,
);
addComponent('components', 'Brief list', 'Small stories told in one sentence.', briefList);
addComponent(
  'components',
  'Story page',
  'The brief, why it matters, then a link to every original source.',
  storyPage,
);
addComponent(
  'components',
  'Top bar',
  'Replaces the masthead on a story. Back always names where it leads.',
  topBar,
);
addComponent(
  'components',
  'Next story',
  'Sits below the source links, so you can keep reading without going back.',
  nextStory,
);
addComponent(
  'components',
  'Section list and screen title',
  'One row for each section, with its story count and leading headline.',
  `<h2 class="screen-title">Sections</h2>${sectionList}`,
);
addComponent('components', 'Bottom tabs', 'Always within reach of a thumb.', bottomTabs);
addComponent(
  'components',
  'End of edition',
  'A clear finish, so you know you’re caught up.',
  editionEnd,
);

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
  '<p class="notice-bar">Today’s edition is running late. This is Wednesday’s.</p><p class="notice-bar" style="border-top: 1px solid var(--color-rule)">You’re offline. Showing your saved copy.</p>',
);
addComponent(
  'states',
  'No image and a very long headline',
  'The layout closes up with no gap or grey box, and the headline is never cut off.',
  leadStory({
    image: '',
    headline:
      'Cohere and Aleph Alpha complete business combination, creating a global sovereign AI powerhouse',
    summary: 'The companies call it the first transatlantic sovereign AI company.',
    source: 'Cohere, TLDR',
  }),
);
addComponent(
  'states',
  'Excerpt instead of a brief',
  'When Haiku isn’t available, the source’s own words appear and are labelled.',
  storyRow({
    headline: 'OpenAI’s Code Review Agent',
    summary: '“OpenAI released a ready-made code review agent in its Agents API beta…”',
    source: 'Excerpt from TLDR AI',
  }),
);
addComponent(
  'states',
  'Nothing saved yet',
  'Says what to do next.',
  `<div class="empty-message">${icon('saved')}<h3>Nothing saved yet</h3><p class="summary">Tap the bookmark on any story to keep it here.</p></div>`,
);
addComponent(
  'states',
  'Loading',
  'Still shapes where the text will be. Rarely seen, because editions are stored on the phone.',
  '<div class="lead-story" aria-label="Loading"><div class="lead-story__image"></div><div class="loading-line" style="width: 92%"></div><div class="loading-line" style="width: 70%"></div><div class="loading-line" style="width: 40%"></div></div>',
);

// Let save buttons and tabs respond, so the samples feel like the real thing.
document.addEventListener('click', (event) => {
  const saveButton = event.target.closest('.save-button');
  if (saveButton) {
    const isSaved = saveButton.getAttribute('aria-pressed') === 'true';
    saveButton.setAttribute('aria-pressed', String(!isSaved));
  }

  const sampleLink = event.target.closest('.sample a[href="#components"]');
  if (sampleLink) event.preventDefault();

  const tab = event.target.closest('.section-strip__link, .bottom-tabs__link');
  if (tab) {
    tab.parentElement.querySelector('[aria-current]')?.removeAttribute('aria-current');
    tab.setAttribute('aria-current', 'true');
  }
});
