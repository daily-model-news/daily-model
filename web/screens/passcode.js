/* Asks for the passcode. Appears once on a new phone, and again if the passcode changes. */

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
