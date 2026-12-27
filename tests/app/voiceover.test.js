/* Where VoiceOver starts on a new screen, without drawing an outline there. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { placeVoiceOver } from '../../web/voiceover.js';

/** Just enough of an element. */
class SampleElement extends EventTarget {
  /** @type {Set<string>} */
  attributes = new Set();
  hadMarkWhenFocused = false;
  setAttribute = (/** @type {string} */ name) => this.attributes.add(name);
  removeAttribute = (/** @type {string} */ name) => this.attributes.delete(name);
  focus = () => (this.hadMarkWhenFocused = this.attributes.has('data-placed-by-app'));
}

test('going back finds the story just read, and draws no outline around it', () => {
  Object.assign(globalThis, { CSS: { escape: (/** @type {string} */ text) => text } });
  const [title, story] = [new SampleElement(), new SampleElement()];
  const screen = /** @type {any} */ ({
    querySelector: (/** @type {string} */ selector) =>
      selector.includes('story-2026-01-05-ab12') ? story : title,
  });

  placeVoiceOver(screen, 'story-2026-01-05-ab12');
  assert.ok(story.hadMarkWhenFocused);
  story.dispatchEvent(new Event('blur'));
  assert.equal(story.attributes.size, 0, 'someone using a keyboard sees outlines again');

  placeVoiceOver(screen, '');
  assert.ok(title.hadMarkWhenFocused);

  const styles = readFileSync(new URL('../../web/app.css', import.meta.url), 'utf8');
  assert.match(styles, /#screen \[data-placed-by-app\]:focus[^{]*\{\s*outline: none;/);
});
