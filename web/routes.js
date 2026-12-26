/*
 * Reads the address after "#", which decides the screen that shows:
 *
 *   #today  #following  #saved  #archive  #choose
 *   #following-openai
 *   #models  #models-reasoning  #models-cost  #models-new
 *   #section-research
 *   #edition-2026-12-24
 *   #story-2026-12-24-<story id>
 */

import { sectionName } from './parts.js';
import { shortDate } from './text.js';

/** Splits "story-2026-12-24-abc" into its kind, date and id. @param {string} route */
export function readRoute(route) {
  const story = route.match(/^story-(\d{4}-\d{2}-\d{2})-(\w+)$/);
  if (story) return { kind: 'story', date: story[1] ?? '', id: story[2] ?? '' };
  const edition = route.match(/^edition-(\d{4}-\d{2}-\d{2})$/);
  if (edition) return { kind: 'edition', date: edition[1] ?? '', id: '' };
  const section = route.match(/^section-(\w+)$/);
  if (section) return { kind: 'section', date: '', id: section[1] ?? '' };
  const interest = route.match(/^following-(.+)$/);
  if (interest) return { kind: 'following', date: '', id: interest[1] ?? '' };
  const models = route.match(/^models(?:-(\w+))?$/);
  if (models) return { kind: 'models', date: '', id: models[1] ?? '' };
  const isKnown = ['following', 'saved', 'archive', 'choose'].includes(route);
  return { kind: isKnown ? route : 'today', date: '', id: '' };
}

/** What a back button to this screen says. @param {string} route */
export function labelFor(route) {
  const { kind, date, id } = readRoute(route);
  if (kind === 'section') return sectionName(id);
  if (kind === 'edition') return shortDate(date);
  return (
    { following: 'Following', models: 'Models', saved: 'Saved', archive: 'Past editions' }[kind] ??
    'Today'
  );
}
