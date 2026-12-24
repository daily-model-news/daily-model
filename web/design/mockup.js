/*
 * The clickable mockup. Each screen is a function that returns markup, and
 * the address after "#" decides which one shows:
 *
 *   #today, #sections, #saved, #section-research, #story-rubin
 */

import { icon } from './icons.js';
import { inBriefIds, leadStoryId, sections, stories } from './mockup-edition.js';

const screenElement = document.getElementById('screen');
const tabsElement = document.getElementById('tabs');
const phoneElement = document.getElementById('phone');
const situationSelect = document.getElementById('option-situation');

const savedStorageKey = 'daily-model-mockup-saved';
const savedIds = new Set(readSavedIds());

// Where each screen was scrolled to, so going back returns to the same spot.
const scrollPositions = new Map();
let currentRoute = '';

// The last list screen visited. A story's back link leads there.
let listRoute = 'today';

const findStory = (id) => stories.find((story) => story.id === id);
const findSection = (id) => sections.find((section) => section.id === id);
const storiesIn = (sectionId) => stories.filter((story) => story.section === sectionId);

/* Saved stories */

function readSavedIds() {
  try {
    return JSON.parse(localStorage.getItem(savedStorageKey)) ?? [];
  } catch {
    return []; // Storage can be blocked. The mockup still works, but forgets on reload.
  }
}

function toggleSaved(id) {
  // Re-adding moves a story to the end, so Saved can show the newest first.
  if (!savedIds.delete(id)) savedIds.add(id);
  try {
    localStorage.setItem(savedStorageKey, JSON.stringify([...savedIds]));
  } catch {
    // See readSavedIds.
  }
}

/* Components */

const saveButton = (story) => `
  <button class="save-button" data-save="${story.id}" aria-pressed="${savedIds.has(story.id)}"
    aria-label="Save: ${story.headline}">${icon('saved')}</button>`;

const sourceLine = (story) => `
  <div class="source-line">
    <span>${story.excerpt ? 'Excerpt from TLDR' : `${story.source.name}, TLDR`}</span>
    ${saveButton(story)}
  </div>`;

const summaryOf = (story) => {
  const text = story.summary ?? story.excerpt;
  return text ? `<p class="summary">${text}</p>` : '';
};

const storyRow = (story) => `
  <article class="story-row">
    <h3 class="story-row__headline"><a href="#story-${story.id}">${story.headline}</a></h3>
    ${summaryOf(story)}
    ${sourceLine(story)}
  </article>`;

// Placeholder artwork: sound waves, for a story about sound generation.
const waveHeights = [18, 34, 58, 92, 70, 118, 146, 104, 132, 84, 110, 62, 88, 46, 66, 30, 16];
const leadImage = () => {
  if (situationSelect.value === 'no-image') return '';
  const bars = waveHeights.map(
    (height, index) =>
      `<rect x="${26 + index * 16}" y="${90 - height / 2}" width="8" height="${height}" fill="${index === 6 ? '#ffffff' : '#8db8f0'}"/>`,
  );
  return `
    <svg class="lead-story__image" viewBox="0 0 320 180" role="img" aria-label="Illustration of a sound wave">
      <rect width="320" height="180" fill="#1f4e8c"/>${bars.join('')}
    </svg>`;
};

const leadStory = (story) => `
  <article class="lead-story">
    ${leadImage()}
    <h2 class="lead-story__headline"><a href="#story-${story.id}">${story.headline}</a></h2>
    ${summaryOf(story)}
    ${sourceLine(story)}
  </article>`;

const topBar = (backRoute, backLabel, action = '') => `
  <div class="top-bar">
    <a class="top-bar__back" href="#${backRoute}">${icon('back')}${backLabel}</a>
    ${action}
  </div>`;

const notices = {
  late: 'Today’s edition is running late. This is Wednesday’s.',
  offline: 'You’re offline. Showing your saved copy.',
};

const noticeBar = () => {
  const notice = notices[situationSelect.value];
  return notice ? `<p class="notice-bar" role="status">${notice}</p>` : '';
};

/* Screens */

function todayScreen() {
  const isLate = situationSelect.value === 'late';
  const shownAbove = [leadStoryId, ...inBriefIds];

  const masthead = `
    <header class="masthead">
      <h1 class="masthead__name" tabindex="-1">The Daily Model</h1>
      <p class="masthead__date">${isLate ? 'Wednesday, December 23' : 'Thursday, December 24'}</p>
    </header>`;

  if (situationSelect.value === 'loading') {
    return `${masthead}
      <div class="lead-story" role="status" aria-label="Loading today’s edition">
        <div class="lead-story__image"></div>
        <div class="loading-line" style="width: 92%"></div>
        <div class="loading-line" style="width: 70%"></div>
        <div class="loading-line" style="width: 40%"></div>
      </div>`;
  }

  const strip = `
    <nav class="section-strip" aria-label="Sections">
      <a class="section-strip__link" href="#today" aria-current="page">Top stories</a>
      ${sections.map(({ id, name }) => `<a class="section-strip__link" href="#section-${id}">${name}</a>`).join('')}
    </nav>`;

  const inBrief = `
    <h2 class="section-heading">In brief</h2>
    <ul class="brief-list">
      ${inBriefIds.map((id) => `<li><a href="#story-${id}">${findStory(id).inBrief}</a></li>`).join('')}
    </ul>`;

  const rest = sections
    .map(({ id, name }) => {
      const rows = storiesIn(id).filter((story) => !shownAbove.includes(story.id));
      return rows.length
        ? `<h2 class="section-heading">${name}</h2>${rows.map(storyRow).join('')}`
        : '';
    })
    .join('');

  return `${noticeBar()}${masthead}${strip}${leadStory(findStory(leadStoryId))}${inBrief}${rest}
    <footer class="edition-end">
      <p>That’s ${isLate ? 'Wednesday’s' : 'today’s'} edition</p>
      <small>${isLate ? 'Today’s will appear here when it’s ready.' : 'The next one arrives tomorrow morning.'}</small>
    </footer>`;
}

const sectionsScreen = () => `
  <h1 class="screen-title" tabindex="-1">Sections</h1>
  <ul class="section-list">
    ${sections
      .map(({ id, name }) => {
        const [first, ...others] = storiesIn(id);
        const count = others.length + 1;
        return `<li><a href="#section-${id}">
          <span><b>${name}</b><small>${count} ${count === 1 ? 'story' : 'stories'}</small></span>
          <p>${first.headline}</p></a></li>`;
      })
      .join('')}
  </ul>`;

const sectionScreen = (id) => `
  <nav class="section-strip" aria-label="Sections">
    <a class="section-strip__link" href="#today">Top stories</a>
    ${sections
      .map(
        (section) =>
          `<a class="section-strip__link" href="#section-${section.id}" ${section.id === id ? 'aria-current="page"' : ''}>${section.name}</a>`,
      )
      .join('')}
  </nav>
  <h1 class="screen-title" tabindex="-1">${findSection(id).name}</h1>
  <div class="section-heading"></div>
  ${storiesIn(id).map(storyRow).join('')}`;

function savedScreen() {
  const saved = [...savedIds].reverse().map(findStory).filter(Boolean);
  const title = '<h1 class="screen-title" tabindex="-1">Saved</h1>';
  if (!saved.length) {
    return `${title}
      <div class="empty-message">${icon('saved')}
        <h3>Nothing saved yet</h3>
        <p class="summary">Tap the bookmark on any story to keep it here.</p>
      </div>`;
  }
  return `${title}<div class="section-heading"></div>${saved.map(storyRow).join('')}`;
}

function storyScreen(id) {
  const story = findStory(id);
  const next = stories[stories.indexOf(story) + 1];
  const body = story.excerpt
    ? `<p class="story-page__brief">${story.excerpt}</p>
       <p class="summary">This is the source’s own wording. Our brief wasn’t available.</p>`
    : `<p class="story-page__brief">${story.brief}</p>
       <p class="story-page__why"><b>Why it matters</b>${story.why}</p>`;

  return `${topBar(listRoute, listLabel(listRoute), saveButton(story))}
    <article class="story-page">
      <p class="story-page__section">${findSection(story.section).name}</p>
      <h1 class="lead-story__headline" tabindex="-1">${story.headline}</h1>
      ${body}
      <div style="margin-top: var(--space-6)">
        <a class="source-link" href="${story.source.url}" target="_blank" rel="noopener">Read at ${story.source.name} ${icon('outward')}</a>
        <a class="source-link" href="https://tldr.tech/ai/2026-12-24" target="_blank" rel="noopener">Read at TLDR AI ${icon('outward')}</a>
      </div>
    </article>
    ${
      next
        ? `<a class="next-story" href="#story-${next.id}"><span><small>Next story</small><b>${next.headline}</b></span>${icon('forward')}</a>`
        : ''
    }`;
}

/* Moving between screens */

function listLabel(route) {
  if (route.startsWith('section-')) return findSection(route.slice('section-'.length)).name;
  return { today: 'Today', sections: 'Sections', saved: 'Saved' }[route];
}

/** Turns the address into a known route, falling back to Today. */
function readRoute() {
  const route = location.hash.slice(1);
  if (['today', 'sections', 'saved'].includes(route)) return route;
  if (route.startsWith('section-') && findSection(route.slice('section-'.length))) return route;
  if (route.startsWith('story-') && findStory(route.slice('story-'.length))) return route;
  return 'today';
}

function renderScreen(route) {
  if (route.startsWith('story-')) return storyScreen(route.slice('story-'.length));
  if (route.startsWith('section-')) return sectionScreen(route.slice('section-'.length));
  return { today: todayScreen, sections: sectionsScreen, saved: savedScreen }[route]();
}

function renderTabs(route) {
  const activeRoute = route.startsWith('story-') ? listRoute : route;
  const activeTab = activeRoute.startsWith('section-') ? 'sections' : activeRoute;
  tabsElement.innerHTML = [
    ['today', 'Today'],
    ['sections', 'Sections'],
    ['saved', 'Saved'],
  ]
    .map(
      ([id, label]) =>
        `<a class="bottom-tabs__link" href="#${id}" ${id === activeTab ? 'aria-current="page"' : ''}>${icon(id)}${label}</a>`,
    )
    .join('');
}

function showCurrentRoute() {
  const route = readRoute();
  const isFirstScreen = currentRoute === '';
  const isStory = route.startsWith('story-');

  if (!isFirstScreen) scrollPositions.set(currentRoute, screenElement.scrollTop);
  if (!isStory) listRoute = route;

  screenElement.innerHTML = renderScreen(route);
  renderTabs(route);
  screenElement.scrollTop = isStory ? 0 : (scrollPositions.get(route) ?? 0);
  revealCurrentSection();

  // Tells VoiceOver that a new screen has opened.
  if (!isFirstScreen) {
    screenElement.querySelector('[tabindex="-1"]')?.focus({ preventScroll: true });
  }
  currentRoute = route;
}

/** Scrolls the section strip sideways so the current section is in view. */
function revealCurrentSection() {
  const strip = screenElement.querySelector('.section-strip');
  const current = strip?.querySelector('[aria-current]');
  if (current) strip.scrollLeft = current.offsetLeft - strip.clientWidth / 3;
}

screenElement.addEventListener('click', (event) => {
  const button = event.target.closest('[data-save]');
  if (!button) return;
  toggleSaved(button.dataset.save);
  // The row stays visible on Saved until you leave, so a mistaken tap can be undone.
  button.setAttribute('aria-pressed', String(savedIds.has(button.dataset.save)));
});

// Tapping the tab you're already on returns to the top, as iPhone apps do.
tabsElement.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (link?.getAttribute('href') === `#${currentRoute}`) screenElement.scrollTo({ top: 0 });
});

document.getElementById('option-mode').addEventListener('change', (event) => {
  phoneElement.dataset.mode = event.target.value;
});

document.getElementById('option-text').addEventListener('change', (event) => {
  document.documentElement.style.fontSize = event.target.value;
});

situationSelect.addEventListener('change', () => {
  scrollPositions.clear();
  currentRoute = '';
  if (location.hash === '#today' || !location.hash) showCurrentRoute();
  else location.hash = 'today';
});

window.addEventListener('hashchange', showCurrentRoute);
showCurrentRoute();
