/* Decides whether a story is about something the reader follows. No AI: it looks for the words. */

import { companies } from './interests.js';

/** @typedef {import('./types').Interest} Interest */
/** @typedef {import('./types').Story} Story */

// Shorter keywords must match a whole word, or "AI" would find "aim" and "air".
const longestWholeWord = 3;

/** @type {Map<string, RegExp>} */
const patterns = new Map();

/** Reads the headline, summary and sources. Whole articles mention too much in passing. @param {Story} story @param {Interest} interest */
export function isAbout(story, interest) {
  const text = [story.headline, story.summary, ...story.links.map((link) => link.name)].join('\n');
  return patternFor(interest).test(text);
}

/** @param {Interest} interest */
function patternFor(interest) {
  const known = patterns.get(interest.id);
  if (known) return known;
  const isCompany = companies.includes(interest);
  const words = [interest.name, ...interest.alsoFinds].map(escapePattern).join('|');
  const isWhole = isCompany || interest.name.length <= longestWholeWord;
  // Capitals matter for companies, so "Meta" doesn't find "meta-learning". Longer keywords
  // match the start of a word, so "chip" finds "chips".
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${words})${isWhole ? '(?![\\p{L}\\p{N}])' : ''}`,
    isCompany ? 'u' : 'iu',
  );
  patterns.set(interest.id, pattern);
  return pattern;
}

/** Lets a keyword such as "C++" be searched for as it is written. @param {string} text */
const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
