/* The panel at the bottom of the screen that explains a word the reader has tapped. */

import { loadGlossary } from './glossary.js';

const panel = /** @type {HTMLElement} */ (document.getElementById('definition'));
const nameElement = /** @type {HTMLElement} */ (panel.querySelector('.definition__name'));
const textElement = /** @type {HTMLElement} */ (panel.querySelector('.definition__text'));

/** @param {HTMLElement} button the word that was tapped */
export async function showDefinition(button) {
  const glossary = await loadGlossary();
  const definition = glossary.find(({ name }) => name === button.dataset.term);
  if (!definition) return;
  nameElement.textContent = definition.name;
  textElement.textContent = definition.explains;
  panel.showPopover();
  // Tells VoiceOver what has opened. Closing the panel returns to the word.
  nameElement.focus({ preventScroll: true });
}

export const hideDefinition = () => panel.hidePopover();
