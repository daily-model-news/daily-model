/* Today's front page. Past editions use the same layout, with a back bar on top. */

import { briefList, leadStory, sectionStrip, sections, storyRow, topBar } from '../parts.js';
import { escapeText, longDate } from '../text.js';

/** @typedef {import('../types').Edition} Edition */

/** @param {import('../types').ScreenContext} context */
export function todayScreen({ edition, notice }) {
  const filledSections = edition.stories.map((story) => story.section);
  return `
    ${notice ? `<p class="notice-bar" role="status">${escapeText(notice)}</p>` : ''}
    ${masthead(edition.date)}
    ${sectionStrip('today', filledSections)}
    ${frontPage(edition)}
    <footer class="edition-end">
      <p>That’s the edition</p>
      <small>The next one arrives in the morning.</small><br>
      <a class="text-link" href="#archive">Past editions</a>
    </footer>`;
}

/** @param {Edition} edition */
export const pastEditionScreen = (edition) => `
  ${topBar('archive', 'Past editions')}
  ${masthead(edition.date)}
  ${frontPage(edition)}
  <footer class="edition-end"><p>End of this edition</p></footer>`;

/** @param {string} date */
const masthead = (date) => `
  <header class="masthead">
    <h1 class="masthead__name" tabindex="-1">The Daily Model</h1>
    <p class="masthead__date">${longDate(date)}</p>
  </header>`;

/** The lead story, the briefs, then everything else by section. @param {Edition} edition */
function frontPage(edition) {
  const { date, stories } = edition;
  const lead = stories.find((story) => story.id === edition.lead_id) ?? stories[0];
  const briefs = stories.filter((story) => edition.brief_ids.includes(story.id));
  const others = stories.filter((story) => story !== lead && !briefs.includes(story));

  const bySection = sections.map(({ id, name }) => {
    const rows = others.filter((story) => story.section === id);
    if (!rows.length) return '';
    return `<h2 class="section-heading">${name}</h2>
      ${rows.map((story) => storyRow(story, date)).join('')}`;
  });
  return `
    ${lead ? leadStory(lead, date) : ''}
    ${briefs.length ? briefList(briefs, date) : ''}
    ${bySection.join('')}`;
}
