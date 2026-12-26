/* Moves VoiceOver to the right place when a screen opens. */

/**
 * Starts at the screen's title. Going back starts at the story just read, so its place isn't lost.
 * @param {Element} screen
 * @param {string} storyJustLeft the story's address, or nothing
 */
export function placeVoiceOver(screen, storyJustLeft) {
  const story = storyJustLeft && screen.querySelector(`a[href="#${CSS.escape(storyJustLeft)}"]`);
  const target = /** @type {HTMLElement | null} */ (
    story || screen.querySelector('[tabindex="-1"]')
  );
  if (!target) return;
  // iPhones outline whatever a script focuses. The reader didn't choose it, so app.css hides that
  // outline until they move on.
  target.setAttribute('data-placed-by-app', '');
  target.addEventListener('blur', () => target.removeAttribute('data-placed-by-app'), {
    once: true,
  });
  target.focus({ preventScroll: true });
}
