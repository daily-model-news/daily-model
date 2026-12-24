/* Asks for the passcode. Appears once on a new phone, and again if the passcode changes. */

import { unlockWith } from '../lock.js';
import { screenTitle } from '../parts.js';

export const passcodeScreen = () => `
  ${screenTitle('The Daily Model')}
  <form class="passcode-form" novalidate>
    <p class="summary">This edition is private. Enter your passcode once, and this phone will remember it.</p>
    <label for="passcode">Passcode</label>
    <div class="passcode-form__field">
      <input id="passcode" name="passcode" type="password" autocomplete="current-password"
        autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go"
        aria-describedby="passcode-message">
      <button type="button" data-show-passcode>Show</button>
    </div>
    <p class="passcode-form__message" id="passcode-message" role="alert"></p>
    <button type="submit">Open</button>
  </form>`;

/**
 * Tries the passcode that was typed, and explains any problem under the field.
 * @param {HTMLFormElement} form
 * @returns {Promise<boolean>} true once the news is unlocked
 */
export async function submitPasscode(form) {
  const input = /** @type {HTMLInputElement} */ (form.querySelector('input'));
  const button = /** @type {HTMLButtonElement} */ (form.querySelector('[type="submit"]'));
  const message = /** @type {HTMLElement} */ (form.querySelector('[role="alert"]'));

  message.textContent = '';
  if (!input.value.trim()) {
    message.textContent = 'Enter your passcode.';
    input.focus();
    return false;
  }
  button.disabled = true;
  button.textContent = 'Opening…';
  try {
    if (await unlockWith(input.value)) return true;
    message.textContent = 'That passcode didn’t match. Check it and try again.';
    input.select();
  } catch (problem) {
    console.error(problem);
    message.textContent = 'Couldn’t reach the news. Check your connection, then try again.';
  }
  button.disabled = false;
  button.textContent = 'Open';
  return false;
}

/** @param {HTMLElement} button */
export function togglePasscodeVisibility(button) {
  const input = /** @type {HTMLInputElement} */ (button.parentElement?.querySelector('input'));
  const willShow = input.type === 'password';
  input.type = willShow ? 'text' : 'password';
  button.textContent = willShow ? 'Hide' : 'Show';
  input.focus();
}
