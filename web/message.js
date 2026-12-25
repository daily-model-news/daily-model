/* A short message above the tabs that says what a tap did, then fades by itself. */

const place = /** @type {HTMLElement} */ (document.getElementById('message'));

/** A new message replaces the last one, and VoiceOver reads it aloud. @param {string} text */
export function showMessage(text) {
  const message = document.createElement('p');
  message.className = 'message';
  message.textContent = text;
  // The time it stays is in design/movement.css.
  message.addEventListener('animationend', () => message.remove());
  place.replaceChildren(message);
}

export const hideMessage = () => place.replaceChildren();
