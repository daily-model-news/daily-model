/*
 * Finds words from the glossary in a story and explains them. No AI: it looks for the words.
 *
 * The explanations are in glossary.json. They are matched here rather than when an edition is
 * built, so a new one also reaches past editions and saved stories.
 */

import { escapeText } from './text.js';

/** @typedef {import('./types').Definition} Definition */
/** @typedef {import('./types').Story} Story */

const mostInBackground = 3;
const mentionsThatMatter = 3; // fewer in an article is only in passing

/** @type {Promise<Definition[]> | undefined} */
let loading;

/** Stories still open without the glossary, only with nothing explained. */
export function loadGlossary() {
  loading ??= fetch('glossary.json')
    .then((response) => {
      if (!response.ok) throw new Error('The glossary did not load');
      return /** @type {Promise<Definition[]>} */ (response.json());
    })
    .catch((problem) => {
      console.error(problem);
      loading = undefined; // The next story tries again.
      return [];
    });
  return loading;
}

/**
 * What to know before reading a story: names in its headline or summary, then those its article
 * keeps mentioning. Widely known names would repeat every day, so they are only tappable.
 * @param {Story} story
 * @param {Definition[]} glossary
 */
export function chooseBackground(story, glossary) {
  const lesserKnownIn = (/** @type {string[]} */ texts) =>
    findDefinitions(texts.join('\n'), glossary)
      .map(({ definition }) => definition)
      .filter((definition) => !definition.isFamiliar);

  /** @type {Map<Definition, number>} */
  const mentions = new Map();
  for (const definition of lesserKnownIn(story.article)) {
    mentions.set(definition, (mentions.get(definition) ?? 0) + 1);
  }
  const keptMentioning = [...mentions]
    .filter(([, count]) => count >= mentionsThatMatter)
    .sort(([, a], [, b]) => b - a)
    .map(([definition]) => definition);
  const inShort = lesserKnownIn([story.headline, story.summary]);
  return [...new Set([...inShort, ...keptMentioning])].slice(0, mostInBackground);
}

/**
 * Makes harmless markup from a story's text, with each explained word as a button the first
 * time it appears.
 * @param {Definition[]} glossary
 */
export function createMarker(glossary) {
  /** @type {Set<Definition>} */
  const marked = new Set();
  return (/** @type {string} */ text) => {
    let markup = '';
    let position = 0;
    for (const { definition, start, end } of findDefinitions(text, glossary)) {
      if (marked.has(definition)) continue;
      marked.add(definition);
      markup += escapeText(text.slice(position, start));
      markup += `<button class="term" type="button" aria-haspopup="dialog" data-term="${escapeText(definition.name)}">${escapeText(text.slice(start, end))}</button>`;
      position = end;
    }
    return markup + escapeText(text.slice(position));
  };
}

/** @param {string} text @param {Definition[]} glossary */
function findDefinitions(text, glossary) {
  if (!glossary.length) return [];
  const { pattern, byWording } = finderFor(glossary);
  return [...text.matchAll(pattern)].flatMap((match) => {
    const wording = plain(match[0]);
    const definition = byWording.get(wording) ?? byWording.get(wording.toLowerCase());
    return definition
      ? [{ definition, start: match.index, end: match.index + match[0].length }]
      : [];
  });
}

/** @type {WeakMap<Definition[], {pattern: RegExp, byWording: Map<string, Definition>}>} */
const finders = new WeakMap();

/** One pattern for every wording, longest first, so "Claude Code" is not taken for "Claude". @param {Definition[]} glossary */
function finderFor(glossary) {
  const known = finders.get(glossary);
  if (known) return known;
  const byWording = new Map(
    glossary.flatMap((definition) => definition.finds.map((wording) => [wording, definition])),
  );
  const wordings = [...byWording.keys()].sort((a, b) => b.length - a.length).map(patternFor);
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${wordings.join('|')})(?![\\p{L}\\p{N}])`,
    'gu',
  );
  const finder = { pattern, byWording };
  finders.set(glossary, finder);
  return finder;
}

/** A wording in small letters is found with any capitals. Others, such as "RAG", need theirs. @param {string} wording */
function patternFor(wording) {
  const isAnyCase = wording === wording.toLowerCase();
  return [...wording]
    .map((letter) => {
      if (letter === '-') return '[-‑]';
      if (letter === "'") return "['’]";
      if (isAnyCase && /[a-z]/.test(letter)) return `[${letter}${letter.toUpperCase()}]`;
      return letter.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    })
    .join('');
}

/** News sites use special hyphens and quotes. The glossary uses the ones on a keyboard. @param {string} text */
const plain = (text) => text.replaceAll('‑', '-').replaceAll('’', "'");
